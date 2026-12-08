/**
 * Tipagens mínimas compatíveis com a File System Access API (Chromium PC: Chrome / Edge)
 * para vinculação opcional da pasta local sincronizada do Google Drive Desktop (ADR-02 Nível 1).
 */
export interface FileSystemPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

export interface BrowserFileSystemWritableFileStream extends WritableStream {
  write(data: string | Blob | BufferSource): Promise<void>;
  close(): Promise<void>;
}

export interface BrowserFileSystemFileHandle {
  readonly kind: 'file';
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<BrowserFileSystemWritableFileStream>;
}

export interface BrowserFileSystemDirectoryHandle {
  readonly kind: 'directory';
  readonly name: string;
  getFileHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<BrowserFileSystemFileHandle>;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<BrowserFileSystemDirectoryHandle>;
  queryPermission?(
    descriptor?: FileSystemPermissionDescriptor
  ): Promise<PermissionState>;
  requestPermission?(
    descriptor?: FileSystemPermissionDescriptor
  ): Promise<PermissionState>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: 'desktop' | 'documents' | 'downloads';
    }) => Promise<BrowserFileSystemDirectoryHandle>;
  }
}
