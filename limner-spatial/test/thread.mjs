// A web Worker for Node, as much of one as bench.mjs and a host's studio use: a module on a real thread of
// node:worker_threads, with `onmessage` and `postMessage` as its globals. This file is both ends of it.
import { Worker as Thread, isMainThread, parentPort, workerData } from 'node:worker_threads';
export class Worker {
  constructor(url) { this.thread = new Thread(new URL(import.meta.url), { workerData: String(url) }); this.thread.unref(); this.thread.on('message', (data) => this.onmessage?.({ data })); this.thread.on('error', (e) => this.onerror?.(e)); }
  postMessage(data, transfer) { this.thread.postMessage(data, transfer); }
  terminate() { return this.thread.terminate(); }
}
if (!isMainThread && typeof workerData === 'string') {
  globalThis.onmessage = null; globalThis.postMessage = (data, transfer) => parentPort.postMessage(data, transfer);
  await import(workerData); parentPort.on('message', (data) => globalThis.onmessage({ data })); // what was sent meanwhile waits in the port
}
