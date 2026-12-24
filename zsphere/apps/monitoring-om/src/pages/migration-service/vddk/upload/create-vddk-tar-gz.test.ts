import { gunzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { VDDK_TAR_GZ_FILE_NAME } from "../constants";
import {
  createVddkTarGz,
  validateVddkFiles,
  VddkFileValidationError,
  type VddkFileValidationErrorCode,
} from "./create-vddk-tar-gz";

const TAR_BLOCK_SIZE = 512;
const VDDK_FILES = ["vddk-8.0.3-linux.tar.gz", "vddk-6.7.3-linux.tar.gz"];

interface TarEntry {
  name: string;
  content: Uint8Array;
}

const createRequiredFiles = () => [
  new File(["eight"], VDDK_FILES[0]),
  new File(["six"], VDDK_FILES[1]),
];

const readBlobAsArrayBuffer = (blob: Blob): Promise<ArrayBuffer> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });

const readNullTerminatedAscii = (
  bytes: Uint8Array,
  offset: number,
  length: number,
): string => {
  const field = bytes.subarray(offset, offset + length);
  const terminator = field.indexOf(0);
  const value = terminator === -1 ? field : field.subarray(0, terminator);
  return new TextDecoder("ascii").decode(value);
};

const readTarOctal = (
  bytes: Uint8Array,
  offset: number,
  length: number,
): number => {
  const value = readNullTerminatedAscii(bytes, offset, length).trim();
  return value ? Number.parseInt(value, 8) : 0;
};

const isZeroBlock = (block: Uint8Array): boolean =>
  block.every((byte) => byte === 0);

const assertValidTarChecksum = (header: Uint8Array): void => {
  const storedChecksum = readTarOctal(header, 148, 8);
  const calculatedChecksum = header.reduce(
    (sum, byte, index) => sum + (index >= 148 && index < 156 ? 0x20 : byte),
    0,
  );
  expect(storedChecksum).toBe(calculatedChecksum);
};

const parseTar = (tarBytes: Uint8Array): TarEntry[] => {
  const entries: TarEntry[] = [];
  let offset = 0;

  while (offset + TAR_BLOCK_SIZE <= tarBytes.length) {
    const header = tarBytes.subarray(offset, offset + TAR_BLOCK_SIZE);
    if (isZeroBlock(header)) {
      expect(
        isZeroBlock(
          tarBytes.subarray(
            offset + TAR_BLOCK_SIZE,
            offset + TAR_BLOCK_SIZE * 2,
          ),
        ),
      ).toBe(true);
      break;
    }

    assertValidTarChecksum(header);
    expect(readNullTerminatedAscii(header, 257, 6)).toBe("ustar");

    const name = readNullTerminatedAscii(header, 0, 100);
    const prefix = readNullTerminatedAscii(header, 345, 155);
    const size = readTarOctal(header, 124, 12);
    const typeFlag = header[156];
    const contentOffset = offset + TAR_BLOCK_SIZE;

    expect(prefix).toBe("");
    expect(typeFlag === 0 || typeFlag === 0x30).toBe(true);
    expect(contentOffset + size).toBeLessThanOrEqual(tarBytes.length);

    entries.push({
      name,
      content: tarBytes.slice(contentOffset, contentOffset + size),
    });

    offset = contentOffset + Math.ceil(size / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE;
  }

  return entries;
};

const expectValidationCode = async (
  files: File[],
  code: VddkFileValidationErrorCode,
) => {
  try {
    await validateVddkFiles(files);
    throw new Error("Expected VDDK file validation to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(VddkFileValidationError);
    expect((error as VddkFileValidationError).code).toBe(code);
  }
};

describe("VDDK tar.gz preparation", () => {
  it("requires exactly two .tar.gz packages", async () => {
    const [file] = createRequiredFiles();
    const [, secondFile] = createRequiredFiles();
    await expectValidationCode([file], "COUNT");
    await expectValidationCode(
      [file, secondFile, new File(["other"], "vddk-arbitrary-extra.tar.gz")],
      "COUNT",
    );
  });

  it("rejects files whose suffix is not .tar.gz", async () => {
    const [, file673] = createRequiredFiles();
    await expectValidationCode(
      [new File(["eight"], "vddk-8.0.3.zip"), file673],
      "SUFFIX",
    );
  });

  it("accepts arbitrary tar.gz file names and returns ordered files", async () => {
    const files = [
      new File(["different 8.0.3 package content"], "vddk-linux-one.tar.gz"),
      new File(["different 6.7.3 package content"], "vddk-linux-two.tar.gz"),
    ];

    await expect(validateVddkFiles(files)).resolves.toEqual(files);
  });

  it("creates one valid tar.gz with exactly two unchanged root entries", async () => {
    const archiveFile = await createVddkTarGz(createRequiredFiles());
    const gzipBytes = new Uint8Array(await readBlobAsArrayBuffer(archiveFile));

    expect(archiveFile.name).toBe(VDDK_TAR_GZ_FILE_NAME);
    expect(archiveFile.type).toBe("application/gzip");
    expect(Array.from(gzipBytes.subarray(0, 3))).toEqual([0x1f, 0x8b, 0x08]);

    const entries = parseTar(gunzipSync(gzipBytes));
    expect(entries.map(({ name }) => name)).toEqual(VDDK_FILES);
    expect(new TextDecoder().decode(entries[0]?.content)).toBe("eight");
    expect(new TextDecoder().decode(entries[1]?.content)).toBe("six");
  });
});
