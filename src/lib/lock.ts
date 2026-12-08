// Blocco dell'app con Face ID / Touch ID / impronta, usando le PASSKEY (WebAuthn).
//
// Come funziona, in breve:
// - "Attiva" crea una passkey sul telefono (iOS la salva nel Portachiavi come "Patrimonio").
// - "Sblocca" chiede al telefono di usare quella passkey: il telefono verifica il tuo volto
//   (o il codice di sblocco) e solo se va bene risponde.
// - Non c'è nessun server: ci basta sapere che il telefono ha verificato l'utente.
//
// È un lucchetto contro chi prende in mano il telefono sbloccato, non una cifratura dei dati.

const CRED_KEY = 'patrimonio.lock.credentialId'

// --- piccole utilità per convertire byte <-> testo (base64url) -------------------
function toBase64Url(bytes: ArrayBuffer): string {
  let s = ''
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n))
}

// --- stato ----------------------------------------------------------------------

function savedCredentialId(): string | null {
  try {
    return localStorage.getItem(CRED_KEY)
  } catch {
    return null
  }
}

/** true se il blocco è attivo. */
export function isLockEnabled(): boolean {
  return savedCredentialId() !== null
}

/** true se il dispositivo ha Face ID / Touch ID / impronta utilizzabili dal browser. */
export async function isLockSupported(): Promise<boolean> {
  if (!window.isSecureContext || !window.PublicKeyCredential) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

// --- azioni ---------------------------------------------------------------------

/** Attiva il blocco: crea la passkey (il telefono chiede Face ID). */
export async function enableLock(): Promise<void> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32), // valore casuale richiesto dal protocollo
      rp: { name: 'Patrimonio', id: location.hostname }, // "sito" a cui appartiene la passkey
      user: { id: randomBytes(16), name: 'Patrimonio', displayName: 'Patrimonio' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform', // Face ID/Touch ID di QUESTO telefono
        userVerification: 'required', // deve verificare il volto/codice, non basta un tocco
        residentKey: 'preferred',
      },
      attestation: 'none',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Passkey non creata.')
  localStorage.setItem(CRED_KEY, toBase64Url(cred.rawId))
}

/**
 * Chiede Face ID. Restituisce true se l'utente è stato verificato.
 * Lancia un errore se l'utente annulla.
 */
export async function unlock(): Promise<boolean> {
  const id = savedCredentialId()
  if (!id) return true // blocco non attivo
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: fromBase64Url(id), transports: ['internal', 'hybrid'] }],
      userVerification: 'required',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!cred) return false
  // Nei dati restituiti, il byte 32 contiene dei "flag": il bit 0x04 = utente verificato (UV)
  const authData = new Uint8Array((cred.response as AuthenticatorAssertionResponse).authenticatorData)
  return (authData[32] & 0x04) !== 0
}

/** Disattiva il blocco (chiede prima Face ID, così nessun altro può toglierlo). */
export async function disableLock(): Promise<boolean> {
  if (!(await unlock())) return false
  localStorage.removeItem(CRED_KEY)
  return true
}
