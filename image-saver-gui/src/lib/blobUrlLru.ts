/** LRU of object URLs keyed by numeric id; revokes on eviction/delete. */
export class BlobUrlLru {
  private readonly map = new Map<number, string>();
  private capacity: number;

  constructor(capacity: number) {
    this.capacity = Math.max(1, capacity);
  }

  setCapacity(capacity: number): void {
    this.capacity = Math.max(1, capacity);
    // Shrink: drop newest entries (Map insertion order — from the end).
    while (this.map.size > this.capacity) {
      let newest: number | undefined;
      for (const key of this.map.keys()) newest = key;
      if (newest === undefined) break;
      const url = this.map.get(newest);
      this.map.delete(newest);
      if (url) URL.revokeObjectURL(url);
    }
  }

  get(id: number): string | undefined {
    const url = this.map.get(id);
    if (url === undefined) return undefined;
    this.map.delete(id);
    this.map.set(id, url);
    return url;
  }

  set(id: number, url: string): void {
    const prev = this.map.get(id);
    if (prev !== undefined) {
      this.map.delete(id);
      if (prev !== url) URL.revokeObjectURL(prev);
    }
    this.map.set(id, url);
    this.evictOverflow();
  }

  delete(id: number): void {
    const url = this.map.get(id);
    if (url === undefined) return;
    this.map.delete(id);
    URL.revokeObjectURL(url);
  }

  private evictOverflow(): void {
    while (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      const evicted = this.map.get(oldest);
      this.map.delete(oldest);
      if (evicted) URL.revokeObjectURL(evicted);
    }
  }
}
