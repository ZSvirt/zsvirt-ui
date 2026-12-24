import { isTarGzFile } from "../../utils";
import { VDDK_TAR_GZ_FILE_NAME } from "../constants";

const TAR_BLOCK_SIZE = 512;
const TAR_END_OF_ARCHIVE = new Uint8Array(TAR_BLOCK_SIZE * 2);
const TAR_FILE_SIZE_FIELD_LENGTH = 12;
const GZIP_STORED_BLOCK_SIZE = 0xffff;
const ARCHIVE_READ_CHUNK_SIZE = 4 * 1024 * 1024;
const GZIP_HEADER = new Uint8Array([
  0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff,
]);
const textEncoder = new TextEncoder();

export type VddkFileValidationErrorCode = "COUNT" | "SUFFIX";

export class VddkFileValidationError extends Error {
  constructor(readonly code: VddkFileValidationErrorCode) {
    super(code);
    this.name = "VddkFileValidationError";
  }
}

export async function validateVddkFiles(
  files: readonly File[],
): Promise<File[]> {
  if (files.length !== 2) {
    throw new VddkFileValidationError("COUNT");
  }

  files.forEach((file) => {
    if (!isTarGzFile(file.name)) {
      throw new VddkFileValidationError("SUFFIX");
    }
  });

  return [...files];
}

const createCrc32Table = (): Uint32Array => {
  const table = new Uint32Array(256);

  for (let index = 0; index < table.length; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
    }
    table[index] = value >>> 0;
  }

  return table;
};

const CRC32_TABLE = createCrc32Table();

const updateCrc32 = (crc: number, bytes: Uint8Array): number => {
  let next = crc;
  for (const byte of bytes) {
    next = (CRC32_TABLE[(next ^ byte) & 0xff] ^ (next >>> 8)) >>> 0;
  }
  return next;
};

const writeUint32LittleEndian = (
  target: Uint8Array,
  offset: number,
  value: number,
): void => {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
};

const writeAscii = (
  target: Uint8Array,
  offset: number,
  length: number,
  value: string,
): void => {
  const bytes = textEncoder.encode(value);
  if (bytes.length > length) {
    throw new RangeError("TAR field value is too long");
  }
  target.set(bytes, offset);
};

const writeTarOctal = (
  target: Uint8Array,
  offset: number,
  length: number,
  value: number,
): void => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("TAR field value is invalid");
  }

  const octal = value.toString(8);
  if (octal.length > length - 1) {
    throw new RangeError("TAR field value is too large");
  }

  writeAscii(target, offset, length, `${octal.padStart(length - 1, "0")}\0`);
};

const createTarHeader = (file: File): Uint8Array => {
  const header = new Uint8Array(TAR_BLOCK_SIZE);

  writeAscii(header, 0, 100, file.name);
  writeTarOctal(header, 100, 8, 0o644);
  writeTarOctal(header, 108, 8, 0);
  writeTarOctal(header, 116, 8, 0);
  writeTarOctal(header, 124, TAR_FILE_SIZE_FIELD_LENGTH, file.size);
  writeTarOctal(header, 136, 12, 0);
  header.fill(0x20, 148, 156);
  header[156] = 0x30;
  writeAscii(header, 257, 6, "ustar\0");
  writeAscii(header, 263, 2, "00");

  let checksum = 0;
  for (const byte of header) {
    checksum += byte;
  }
  writeAscii(header, 148, 8, `${checksum.toString(8).padStart(6, "0")}\0 `);

  return header;
};

const getTarPaddingSize = (fileSize: number): number => {
  const remainder = fileSize % TAR_BLOCK_SIZE;
  return remainder === 0 ? 0 : TAR_BLOCK_SIZE - remainder;
};

const readBlobAsArrayBuffer = async (blob: Blob): Promise<ArrayBuffer> => {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer();
  }

  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
};

class StoredGzipWriter {
  private readonly parts: BlobPart[] = [GZIP_HEADER];

  private crc32 = 0xffffffff;

  private size = 0;

  private completed = false;

  write(bytes: Uint8Array): void {
    if (this.completed) {
      throw new Error("The gzip archive has already been finalized");
    }

    if (bytes.length === 0) {
      return;
    }

    this.crc32 = updateCrc32(this.crc32, bytes);
    this.size = (this.size + bytes.length) >>> 0;

    for (
      let offset = 0;
      offset < bytes.length;
      offset += GZIP_STORED_BLOCK_SIZE
    ) {
      const length = Math.min(GZIP_STORED_BLOCK_SIZE, bytes.length - offset);
      this.appendStoredBlock(bytes.subarray(offset, offset + length), false);
    }
  }

  finish(): Blob {
    if (this.completed) {
      throw new Error("The gzip archive has already been finalized");
    }
    this.completed = true;

    this.appendStoredBlock(new Uint8Array(), true);

    const trailer = new Uint8Array(8);
    writeUint32LittleEndian(trailer, 0, (this.crc32 ^ 0xffffffff) >>> 0);
    writeUint32LittleEndian(trailer, 4, this.size);
    this.parts.push(trailer);

    return new Blob(this.parts, { type: "application/gzip" });
  }

  private appendStoredBlock(bytes: Uint8Array, isFinal: boolean): void {
    const header = new Uint8Array(5);
    const length = bytes.length;
    const complement = ~length & 0xffff;

    header[0] = isFinal ? 0x01 : 0x00;
    header[1] = length & 0xff;
    header[2] = (length >>> 8) & 0xff;
    header[3] = complement & 0xff;
    header[4] = (complement >>> 8) & 0xff;
    this.parts.push(header);
    if (length > 0) {
      this.parts.push(new Uint8Array(bytes));
    }
  }
}

const appendFileToArchive = async (
  archive: StoredGzipWriter,
  file: File,
): Promise<void> => {
  for (let offset = 0; offset < file.size; offset += ARCHIVE_READ_CHUNK_SIZE) {
    const chunk = file.slice(
      offset,
      Math.min(offset + ARCHIVE_READ_CHUNK_SIZE, file.size),
    );
    archive.write(new Uint8Array(await readBlobAsArrayBuffer(chunk)));
  }
};

export async function createVddkTarGz(files: readonly File[]): Promise<File> {
  const validatedFiles = await validateVddkFiles(files);
  const archive = new StoredGzipWriter();

  for (const file of validatedFiles) {
    archive.write(createTarHeader(file));
    await appendFileToArchive(archive, file);

    const paddingSize = getTarPaddingSize(file.size);
    if (paddingSize > 0) {
      archive.write(new Uint8Array(paddingSize));
    }
  }

  archive.write(TAR_END_OF_ARCHIVE);

  return new File([archive.finish()], VDDK_TAR_GZ_FILE_NAME, {
    type: "application/gzip",
  });
}
