// face.js — ເປີດລັອກດ້ວຍ Face ID / Touch ID ຜ່ານ passkey ໃນເຄື່ອງ. ບໍ່ມີ server: ເປັນພຽງລັອກໜ້າຈໍ ຄືກັບ PIN
import { b64, un64 } from './db.js';
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const UV = 4;                                               // ບິດ "ກວດໜ້າ/ລາຍນິ້ວມື/ລະຫັດເຄື່ອງແລ້ວ" ໃນ authenticatorData

export const faceOk = () => !!globalThis.PublicKeyCredential;
export const verified = data => !!(new Uint8Array(data)[32] & UV);

// ເອີ້ນທັນທີໃນ tap handler (iOS ຕ້ອງການການກົດຈາກຜູ້ໃຊ້)
export async function faceAdd() {
  const c = await navigator.credentials.create({ publicKey: {
    challenge: rand(32), rp: { name: 'banxi' }, user: { id: rand(16), name: 'banxi', displayName: 'banxi' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000
  } });
  return { id: b64(new Uint8Array(c.rawId)) };
}
export async function faceCheck(face) {
  const c = await navigator.credentials.get({ publicKey: {
    challenge: rand(32), allowCredentials: [{ type: 'public-key', id: un64(face.id), transports: ['internal'] }], userVerification: 'required', timeout: 60000
  } });
  return b64(new Uint8Array(c.rawId)) === face.id && verified(c.response.authenticatorData);
}
