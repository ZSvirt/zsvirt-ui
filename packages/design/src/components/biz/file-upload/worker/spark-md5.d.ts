/**
 * spark-md5.js 经 importScripts 引入 worker 全局作用域,无官方类型,
 * 此处按 file-upload 实际用到的方法做最小声明。
 */
interface SparkMD5BufferHasher {
  append(buffer: ArrayBuffer): SparkMD5BufferHasher;
  end(): string;
}

declare const SparkMD5: {
  ArrayBuffer: new () => SparkMD5BufferHasher;
};
