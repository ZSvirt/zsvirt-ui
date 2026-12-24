const DB_NAME = "zsv-upload-file-handles";
const DB_VERSION = 1;
const STORE_NAME = "handles";
const KEY_PREFIX = "upload-file-handle::";
export const DEFAULT_UPLOAD_FILE_HANDLE_MAX_AGE = 74 * 60 * 60 * 1000;

type UploadFileHandlePermissionMode = "read" | "readwrite";

interface UploadFileHandlePermissionDescriptor {
  mode?: UploadFileHandlePermissionMode;
}

export interface UploadFileHandle {
  name?: string;
  kind?: string;
  getFile: () => Promise<File>;
  queryPermission?: (
    descriptor?: UploadFileHandlePermissionDescriptor,
  ) => Promise<PermissionState>;
  requestPermission?: (
    descriptor?: UploadFileHandlePermissionDescriptor,
  ) => Promise<PermissionState>;
}

export interface StoredUploadFileHandle {
  hash: string;
  handle: UploadFileHandle;
  fileName: string;
  fileSize: number;
  lastModified: number;
  savedAt: number;
}

type WindowWithFilePicker = Window & {
  showOpenFilePicker?: (options?: {
    excludeAcceptAllOption?: boolean;
    multiple?: boolean;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<UploadFileHandle[]>;
};

const getStoreKey = (hash: string) => `${KEY_PREFIX}${hash}`;

const getIndexedDB = () => {
  if (typeof window === "undefined") {
    return;
  }
  return window.indexedDB;
};

const openUploadFileHandleDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const indexedDB = getIndexedDB();
    if (!indexedDB) {
      reject(new Error("IndexedDB is not available"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onerror = () => {
      reject(request.error ?? new Error("Failed to open upload handle DB"));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };
  });

const runStoreRequest = async <T>(
  mode: IDBTransactionMode,
  createRequest: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> => {
  const db = await openUploadFileHandleDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = createRequest(store);

    request.onerror = () => {
      reject(request.error ?? new Error("Upload handle DB request failed"));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    transaction.oncomplete = () => {
      db.close();
    };

    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("Upload handle DB transaction failed"),
      );
      db.close();
    };

    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("Upload handle DB transaction aborted"),
      );
      db.close();
    };
  });
};

export const isFileSystemAccessSupported = () =>
  typeof window !== "undefined" &&
  typeof (window as WindowWithFilePicker).showOpenFilePicker === "function" &&
  Boolean(getIndexedDB());

export const pickUploadFileHandle = async (
  accept: string[],
): Promise<{ file: File; handle: UploadFileHandle } | null> => {
  if (!isFileSystemAccessSupported()) {
    return null;
  }

  const handles =
    (await (window as WindowWithFilePicker).showOpenFilePicker?.({
      excludeAcceptAllOption: false,
      multiple: false,
      types: [
        {
          description: "Upload file",
          accept: {
            "application/octet-stream": accept,
          },
        },
      ],
    })) ?? [];
  const [handle] = handles;

  if (!handle) {
    return null;
  }

  const file = await handle.getFile();
  return { file, handle };
};

export const saveUploadFileHandle = async (
  hash: string,
  handle: UploadFileHandle,
  file: File,
): Promise<StoredUploadFileHandle> => {
  const record: StoredUploadFileHandle = {
    hash,
    handle,
    fileName: file.name,
    fileSize: file.size,
    lastModified: file.lastModified,
    savedAt: Date.now(),
  };

  await runStoreRequest("readwrite", (store) =>
    store.put(record, getStoreKey(hash)),
  );

  return record;
};

export const getUploadFileHandle = async (
  hash: string | undefined,
): Promise<StoredUploadFileHandle | null> => {
  if (!hash) {
    return null;
  }

  try {
    const record = await runStoreRequest<StoredUploadFileHandle | undefined>(
      "readonly",
      (store) => store.get(getStoreKey(hash)),
    );
    return record ?? null;
  } catch {
    return null;
  }
};

export const removeUploadFileHandle = async (hash: string | undefined) => {
  if (!hash) {
    return;
  }

  await runStoreRequest("readwrite", (store) =>
    store.delete(getStoreKey(hash)),
  );
};

export const cleanupExpiredUploadFileHandles = async (
  maxAgeMs = DEFAULT_UPLOAD_FILE_HANDLE_MAX_AGE,
) => {
  const expiredBefore = Date.now() - maxAgeMs;
  const db = await openUploadFileHandleDb();

  return new Promise<number>((resolve, reject) => {
    let removedCount = 0;
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.openCursor();

    request.onerror = () => {
      reject(request.error ?? new Error("Upload handle DB cursor failed"));
    };

    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        return;
      }

      const record = cursor.value as
        | Partial<StoredUploadFileHandle>
        | undefined;
      const savedAt = Number(record?.savedAt);
      if (Number.isFinite(savedAt) && savedAt < expiredBefore) {
        cursor.delete();
        removedCount += 1;
      }
      cursor.continue();
    };

    transaction.oncomplete = () => {
      db.close();
      resolve(removedCount);
    };

    transaction.onerror = () => {
      reject(transaction.error ?? new Error("Upload handle DB cleanup failed"));
      db.close();
    };

    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("Upload handle DB cleanup aborted"),
      );
      db.close();
    };
  });
};

export const requestUploadFileReadPermission = async (
  handle: UploadFileHandle,
) => {
  const descriptor: UploadFileHandlePermissionDescriptor = { mode: "read" };

  if (handle.requestPermission) {
    return (await handle.requestPermission(descriptor)) === "granted";
  }

  if (handle.queryPermission) {
    return (await handle.queryPermission(descriptor)) === "granted";
  }

  return true;
};

export const queryUploadFileReadPermission = async (
  handle: UploadFileHandle,
) => {
  if (!handle.queryPermission) {
    return true;
  }

  return (await handle.queryPermission({ mode: "read" })) === "granted";
};
