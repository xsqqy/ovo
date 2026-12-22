const keyPair = await crypto.subtle.generateKey(
  { name: 'ECDSA', namedCurve: 'P-256' },
  true,
  ['sign', 'verify']
);

const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
const privateJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

console.log(JSON.stringify({
  publicKey: base64url(publicRaw),
  privateKey: privateJwk.d
}, null, 2));
