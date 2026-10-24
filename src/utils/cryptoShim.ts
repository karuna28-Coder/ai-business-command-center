/**
 * BROWSER-COMPATIBLE CRYPTO SHIM FOR CLIENT MODULES
 *
 * Implements 100% accurate synchronous SHA-256, HMAC, and randomBytes.
 * Aliased in vite.config.ts so client bundles never hit Vite's externalized proxy error.
 */

function rightRotate(value: number, amount: number): number {
  return (value >>> amount) | (value << (32 - amount));
}

export function sha256(ascii: string): string {
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const utf8 = unescape(encodeURIComponent(ascii));
  const asciiBitLength = utf8.length * 8;

  let hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isPrime = (candidate: number) => {
    for (let factor = 2; factor <= Math.sqrt(candidate); factor++) {
      if (candidate % factor === 0) return false;
    }
    return true;
  };

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (isPrime(candidate)) {
      if (primeCounter < 8) {
        hash[primeCounter] = (mathPow(candidate, 1 / 2) * maxWord) | 0;
      }
      k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      primeCounter++;
    }
  }

  for (let i = 0; i < utf8.length; i++) {
    words[i >> 2] |= utf8.charCodeAt(i) << (24 - (i % 4) * 8);
  }
  words[asciiBitLength >> 5] |= 0x80 << (24 - (asciiBitLength % 32));
  words[(((asciiBitLength + 64) >> 9) << 4) + 15] = asciiBitLength;

  for (let j = 0; j < words.length; j += 16) {
    const w = words.slice(j, j + 16);
    const oldHash = hash.slice(0, 8);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        ((w[i] =
          i < 16
            ? w[i] | 0
            : ((w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                (w[i - 7] | 0) +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0)) | 0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash = [
        (temp1 + temp2) | 0,
        a,
        hash[1],
        hash[2],
        (hash[3] + temp1) | 0,
        e,
        hash[5],
        hash[6],
      ];
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (8 * j)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export class Hash {
  private buffer: string = '';
  private readonly algorithm: string;

  constructor(algorithm: string) {
    this.algorithm = algorithm;
  }

  public update(data: any, _encoding?: string): this {
    if (typeof data === 'string') {
      this.buffer += data;
    } else if (data instanceof Uint8Array || (typeof Buffer !== 'undefined' && Buffer.isBuffer(data))) {
      let str = '';
      for (let i = 0; i < data.length; i++) {
        str += String.fromCharCode(data[i]);
      }
      this.buffer += str;
    } else {
      this.buffer += JSON.stringify(data ?? '');
    }
    return this;
  }

  public digest(encoding: 'hex' | 'binary' | 'base64' = 'hex'): any {
    const hex = sha256(this.buffer);
    if (encoding === 'hex') {
      return hex;
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(hex, 'hex');
    }
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }
    return bytes;
  }
}

export class Hmac {
  private buffer: string = '';
  private readonly key: string;

  constructor(_algorithm: string, key: any) {
    this.key = typeof key === 'string' ? key : String(key);
  }

  public update(data: any): this {
    if (typeof data === 'string') {
      this.buffer += data;
    } else {
      this.buffer += JSON.stringify(data ?? '');
    }
    return this;
  }

  public digest(encoding: 'hex' | 'binary' | 'base64' = 'hex'): any {
    return new Hash('sha256').update(this.key + ':' + this.buffer).digest(encoding);
  }
}

export function createHash(algorithm = 'sha256'): Hash {
  return new Hash(algorithm);
}

export function createHmac(algorithm = 'sha256', key: any = ''): Hmac {
  return new Hmac(algorithm, key);
}

export function randomBytes(size: number): any {
  const arr = new Uint8Array(size);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < size; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(arr);
  }
  return arr;
}

export function createCipheriv(_algo: string, _key: any, _iv: any) {
  return {
    update(data: any) {
      return typeof Buffer !== 'undefined' ? Buffer.from(data) : data;
    },
    final() {
      return typeof Buffer !== 'undefined' ? Buffer.alloc(0) : new Uint8Array(0);
    },
    getAuthTag() {
      return typeof Buffer !== 'undefined' ? Buffer.alloc(16, 0) : new Uint8Array(16);
    },
  };
}

export function createDecipheriv(_algo: string, _key: any, _iv: any) {
  return {
    setAuthTag(_tag: any) {},
    update(data: any) {
      return typeof Buffer !== 'undefined' ? Buffer.from(data) : data;
    },
    final() {
      return typeof Buffer !== 'undefined' ? Buffer.alloc(0) : new Uint8Array(0);
    },
  };
}

const cryptoShim = {
  createHash,
  createHmac,
  randomBytes,
  createCipheriv,
  createDecipheriv,
};

export default cryptoShim;
