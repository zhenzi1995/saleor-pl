import { randomInt } from 'crypto';
import { Readable as Readable$1 } from 'node:stream';
import require$$0 from 'stream';
import crypto$1 from 'node:crypto';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
function concat(...buffers) {
    const size = buffers.reduce((acc, { length }) => acc + length, 0);
    const buf = new Uint8Array(size);
    let i = 0;
    for (const buffer of buffers) {
        buf.set(buffer, i);
        i += buffer.length;
    }
    return buf;
}
function encode(string) {
    const bytes = new Uint8Array(string.length);
    for (let i = 0; i < string.length; i++) {
        const code = string.charCodeAt(i);
        if (code > 127) {
            throw new TypeError('non-ASCII string encountered in encode()');
        }
        bytes[i] = code;
    }
    return bytes;
}

function decodeBase64(encoded) {
    if (Uint8Array.fromBase64) {
        return Uint8Array.fromBase64(encoded);
    }
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function decode(input) {
    if (Uint8Array.fromBase64) {
        return Uint8Array.fromBase64(typeof input === 'string' ? input : decoder.decode(input), {
            alphabet: 'base64url',
        });
    }
    let encoded = input;
    if (encoded instanceof Uint8Array) {
        encoded = decoder.decode(encoded);
    }
    encoded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    try {
        return decodeBase64(encoded);
    }
    catch {
        throw new TypeError('The input to be decoded is not correctly encoded.');
    }
}

const unusable = (name, prop = 'algorithm.name') => new TypeError(`CryptoKey does not support this operation, its ${prop} must be ${name}`);
const isAlgorithm = (algorithm, name) => algorithm.name === name;
function getHashLength(hash) {
    return parseInt(hash.name.slice(4), 10);
}
function checkHashLength(algorithm, expected) {
    const actual = getHashLength(algorithm.hash);
    if (actual !== expected)
        throw unusable(`SHA-${expected}`, 'algorithm.hash');
}
function getNamedCurve(alg) {
    switch (alg) {
        case 'ES256':
            return 'P-256';
        case 'ES384':
            return 'P-384';
        case 'ES512':
            return 'P-521';
        default:
            throw new Error('unreachable');
    }
}
function checkUsage(key, usage) {
    if (usage && !key.usages.includes(usage)) {
        throw new TypeError(`CryptoKey does not support this operation, its usages must include ${usage}.`);
    }
}
function checkSigCryptoKey(key, alg, usage) {
    switch (alg) {
        case 'HS256':
        case 'HS384':
        case 'HS512': {
            if (!isAlgorithm(key.algorithm, 'HMAC'))
                throw unusable('HMAC');
            checkHashLength(key.algorithm, parseInt(alg.slice(2), 10));
            break;
        }
        case 'RS256':
        case 'RS384':
        case 'RS512': {
            if (!isAlgorithm(key.algorithm, 'RSASSA-PKCS1-v1_5'))
                throw unusable('RSASSA-PKCS1-v1_5');
            checkHashLength(key.algorithm, parseInt(alg.slice(2), 10));
            break;
        }
        case 'PS256':
        case 'PS384':
        case 'PS512': {
            if (!isAlgorithm(key.algorithm, 'RSA-PSS'))
                throw unusable('RSA-PSS');
            checkHashLength(key.algorithm, parseInt(alg.slice(2), 10));
            break;
        }
        case 'Ed25519':
        case 'EdDSA': {
            if (!isAlgorithm(key.algorithm, 'Ed25519'))
                throw unusable('Ed25519');
            break;
        }
        case 'ML-DSA-44':
        case 'ML-DSA-65':
        case 'ML-DSA-87': {
            if (!isAlgorithm(key.algorithm, alg))
                throw unusable(alg);
            break;
        }
        case 'ES256':
        case 'ES384':
        case 'ES512': {
            if (!isAlgorithm(key.algorithm, 'ECDSA'))
                throw unusable('ECDSA');
            const expected = getNamedCurve(alg);
            const actual = key.algorithm.namedCurve;
            if (actual !== expected)
                throw unusable(expected, 'algorithm.namedCurve');
            break;
        }
        default:
            throw new TypeError('CryptoKey does not support this operation');
    }
    checkUsage(key, usage);
}

function message(msg, actual, ...types) {
    types = types.filter(Boolean);
    if (types.length > 2) {
        const last = types.pop();
        msg += `one of type ${types.join(', ')}, or ${last}.`;
    }
    else if (types.length === 2) {
        msg += `one of type ${types[0]} or ${types[1]}.`;
    }
    else {
        msg += `of type ${types[0]}.`;
    }
    if (actual == null) {
        msg += ` Received ${actual}`;
    }
    else if (typeof actual === 'function' && actual.name) {
        msg += ` Received function ${actual.name}`;
    }
    else if (typeof actual === 'object' && actual != null) {
        if (actual.constructor?.name) {
            msg += ` Received an instance of ${actual.constructor.name}`;
        }
    }
    return msg;
}
const invalidKeyInput = (actual, ...types) => message('Key must be ', actual, ...types);
const withAlg = (alg, actual, ...types) => message(`Key for the ${alg} algorithm must be `, actual, ...types);

class JOSEError extends Error {
    static code = 'ERR_JOSE_GENERIC';
    code = 'ERR_JOSE_GENERIC';
    constructor(message, options) {
        super(message, options);
        this.name = this.constructor.name;
        Error.captureStackTrace?.(this, this.constructor);
    }
}
class JWTClaimValidationFailed extends JOSEError {
    static code = 'ERR_JWT_CLAIM_VALIDATION_FAILED';
    code = 'ERR_JWT_CLAIM_VALIDATION_FAILED';
    claim;
    reason;
    payload;
    constructor(message, payload, claim = 'unspecified', reason = 'unspecified') {
        super(message, { cause: { claim, reason, payload } });
        this.claim = claim;
        this.reason = reason;
        this.payload = payload;
    }
}
class JWTExpired extends JOSEError {
    static code = 'ERR_JWT_EXPIRED';
    code = 'ERR_JWT_EXPIRED';
    claim;
    reason;
    payload;
    constructor(message, payload, claim = 'unspecified', reason = 'unspecified') {
        super(message, { cause: { claim, reason, payload } });
        this.claim = claim;
        this.reason = reason;
        this.payload = payload;
    }
}
class JOSEAlgNotAllowed extends JOSEError {
    static code = 'ERR_JOSE_ALG_NOT_ALLOWED';
    code = 'ERR_JOSE_ALG_NOT_ALLOWED';
}
class JOSENotSupported extends JOSEError {
    static code = 'ERR_JOSE_NOT_SUPPORTED';
    code = 'ERR_JOSE_NOT_SUPPORTED';
}
class JWSInvalid extends JOSEError {
    static code = 'ERR_JWS_INVALID';
    code = 'ERR_JWS_INVALID';
}
class JWTInvalid extends JOSEError {
    static code = 'ERR_JWT_INVALID';
    code = 'ERR_JWT_INVALID';
}
class JWKSInvalid extends JOSEError {
    static code = 'ERR_JWKS_INVALID';
    code = 'ERR_JWKS_INVALID';
}
class JWKSNoMatchingKey extends JOSEError {
    static code = 'ERR_JWKS_NO_MATCHING_KEY';
    code = 'ERR_JWKS_NO_MATCHING_KEY';
    constructor(message = 'no applicable key found in the JSON Web Key Set', options) {
        super(message, options);
    }
}
class JWKSMultipleMatchingKeys extends JOSEError {
    [Symbol.asyncIterator];
    static code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
    code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
    constructor(message = 'multiple matching keys found in the JSON Web Key Set', options) {
        super(message, options);
    }
}
class JWKSTimeout extends JOSEError {
    static code = 'ERR_JWKS_TIMEOUT';
    code = 'ERR_JWKS_TIMEOUT';
    constructor(message = 'request timed out', options) {
        super(message, options);
    }
}
class JWSSignatureVerificationFailed extends JOSEError {
    static code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
    code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
    constructor(message = 'signature verification failed', options) {
        super(message, options);
    }
}

const isCryptoKey = (key) => {
    if (key?.[Symbol.toStringTag] === 'CryptoKey')
        return true;
    try {
        return key instanceof CryptoKey;
    }
    catch {
        return false;
    }
};
const isKeyObject = (key) => key?.[Symbol.toStringTag] === 'KeyObject';
const isKeyLike = (key) => isCryptoKey(key) || isKeyObject(key);

function decodeBase64url(value, label, ErrorClass) {
    try {
        return decode(value);
    }
    catch {
        throw new ErrorClass(`Failed to base64url decode the ${label}`);
    }
}

const isObjectLike = (value) => typeof value === 'object' && value !== null;
function isObject(input) {
    if (!isObjectLike(input) || Object.prototype.toString.call(input) !== '[object Object]') {
        return false;
    }
    if (Object.getPrototypeOf(input) === null) {
        return true;
    }
    let proto = input;
    while (Object.getPrototypeOf(proto) !== null) {
        proto = Object.getPrototypeOf(proto);
    }
    return Object.getPrototypeOf(input) === proto;
}
function isDisjoint(...headers) {
    const sources = headers.filter(Boolean);
    if (sources.length === 0 || sources.length === 1) {
        return true;
    }
    let acc;
    for (const header of sources) {
        const parameters = Object.keys(header);
        if (!acc || acc.size === 0) {
            acc = new Set(parameters);
            continue;
        }
        for (const parameter of parameters) {
            if (acc.has(parameter)) {
                return false;
            }
            acc.add(parameter);
        }
    }
    return true;
}
const isJWK = (key) => isObject(key) && typeof key.kty === 'string';
const isPrivateJWK = (key) => key.kty !== 'oct' &&
    ((key.kty === 'AKP' && typeof key.priv === 'string') || typeof key.d === 'string');
const isPublicJWK = (key) => key.kty !== 'oct' && key.d === undefined && key.priv === undefined;
const isSecretJWK = (key) => key.kty === 'oct' && typeof key.k === 'string';

function checkKeyLength(alg, key) {
    if (alg.startsWith('RS') || alg.startsWith('PS')) {
        const { modulusLength } = key.algorithm;
        if (typeof modulusLength !== 'number' || modulusLength < 2048) {
            throw new TypeError(`${alg} requires key modulusLength to be 2048 bits or larger`);
        }
    }
}
function subtleAlgorithm(alg, algorithm) {
    const hash = `SHA-${alg.slice(-3)}`;
    switch (alg) {
        case 'HS256':
        case 'HS384':
        case 'HS512':
            return { hash, name: 'HMAC' };
        case 'PS256':
        case 'PS384':
        case 'PS512':
            return { hash, name: 'RSA-PSS', saltLength: parseInt(alg.slice(-3), 10) >> 3 };
        case 'RS256':
        case 'RS384':
        case 'RS512':
            return { hash, name: 'RSASSA-PKCS1-v1_5' };
        case 'ES256':
        case 'ES384':
        case 'ES512':
            return { hash, name: 'ECDSA', namedCurve: algorithm.namedCurve };
        case 'Ed25519':
        case 'EdDSA':
            return { name: 'Ed25519' };
        case 'ML-DSA-44':
        case 'ML-DSA-65':
        case 'ML-DSA-87':
            return { name: alg };
        default:
            throw new JOSENotSupported(`alg ${alg} is not supported either by JOSE or your javascript runtime`);
    }
}
async function getSigKey(alg, key, usage) {
    if (key instanceof Uint8Array) {
        if (!alg.startsWith('HS')) {
            throw new TypeError(invalidKeyInput(key, 'CryptoKey', 'KeyObject', 'JSON Web Key'));
        }
        return crypto.subtle.importKey('raw', key, { hash: `SHA-${alg.slice(-3)}`, name: 'HMAC' }, false, [usage]);
    }
    checkSigCryptoKey(key, alg, usage);
    return key;
}
async function verify(alg, key, signature, data) {
    const cryptoKey = await getSigKey(alg, key, 'verify');
    checkKeyLength(alg, cryptoKey);
    const algorithm = subtleAlgorithm(alg, cryptoKey.algorithm);
    try {
        return await crypto.subtle.verify(algorithm, cryptoKey, signature, data);
    }
    catch {
        return false;
    }
}

const unsupportedAlg = 'Invalid or unsupported JWK "alg" (Algorithm) Parameter value';
function subtleMapping(jwk) {
    let algorithm;
    let keyUsages;
    switch (jwk.kty) {
        case 'AKP': {
            switch (jwk.alg) {
                case 'ML-DSA-44':
                case 'ML-DSA-65':
                case 'ML-DSA-87':
                    algorithm = { name: jwk.alg };
                    keyUsages = jwk.priv ? ['sign'] : ['verify'];
                    break;
                default:
                    throw new JOSENotSupported(unsupportedAlg);
            }
            break;
        }
        case 'RSA': {
            switch (jwk.alg) {
                case 'PS256':
                case 'PS384':
                case 'PS512':
                    algorithm = { name: 'RSA-PSS', hash: `SHA-${jwk.alg.slice(-3)}` };
                    keyUsages = jwk.d ? ['sign'] : ['verify'];
                    break;
                case 'RS256':
                case 'RS384':
                case 'RS512':
                    algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: `SHA-${jwk.alg.slice(-3)}` };
                    keyUsages = jwk.d ? ['sign'] : ['verify'];
                    break;
                case 'RSA-OAEP':
                case 'RSA-OAEP-256':
                case 'RSA-OAEP-384':
                case 'RSA-OAEP-512':
                    algorithm = {
                        name: 'RSA-OAEP',
                        hash: `SHA-${parseInt(jwk.alg.slice(-3), 10) || 1}`,
                    };
                    keyUsages = jwk.d ? ['decrypt', 'unwrapKey'] : ['encrypt', 'wrapKey'];
                    break;
                default:
                    throw new JOSENotSupported(unsupportedAlg);
            }
            break;
        }
        case 'EC': {
            switch (jwk.alg) {
                case 'ES256':
                case 'ES384':
                case 'ES512':
                    algorithm = {
                        name: 'ECDSA',
                        namedCurve: { ES256: 'P-256', ES384: 'P-384', ES512: 'P-521' }[jwk.alg],
                    };
                    keyUsages = jwk.d ? ['sign'] : ['verify'];
                    break;
                case 'ECDH-ES':
                case 'ECDH-ES+A128KW':
                case 'ECDH-ES+A192KW':
                case 'ECDH-ES+A256KW':
                    algorithm = { name: 'ECDH', namedCurve: jwk.crv };
                    keyUsages = jwk.d ? ['deriveBits'] : [];
                    break;
                default:
                    throw new JOSENotSupported(unsupportedAlg);
            }
            break;
        }
        case 'OKP': {
            switch (jwk.alg) {
                case 'Ed25519':
                case 'EdDSA':
                    algorithm = { name: 'Ed25519' };
                    keyUsages = jwk.d ? ['sign'] : ['verify'];
                    break;
                case 'ECDH-ES':
                case 'ECDH-ES+A128KW':
                case 'ECDH-ES+A192KW':
                case 'ECDH-ES+A256KW':
                    algorithm = { name: jwk.crv };
                    keyUsages = jwk.d ? ['deriveBits'] : [];
                    break;
                default:
                    throw new JOSENotSupported(unsupportedAlg);
            }
            break;
        }
        default:
            throw new JOSENotSupported('Invalid or unsupported JWK "kty" (Key Type) Parameter value');
    }
    return { algorithm, keyUsages };
}
async function jwkToKey(jwk) {
    if (!jwk.alg) {
        throw new TypeError('"alg" argument is required when "jwk.alg" is not present');
    }
    const { algorithm, keyUsages } = subtleMapping(jwk);
    const keyData = { ...jwk };
    if (keyData.kty !== 'AKP') {
        delete keyData.alg;
    }
    delete keyData.use;
    return crypto.subtle.importKey('jwk', keyData, algorithm, jwk.ext ?? (jwk.d || jwk.priv ? false : true), jwk.key_ops ?? keyUsages);
}

const unusableForAlg = 'given KeyObject instance cannot be used for this algorithm';
let cache$1;
const handleJWK = async (key, jwk, alg, freeze = false) => {
    cache$1 ||= new WeakMap();
    let cached = cache$1.get(key);
    if (cached?.[alg]) {
        return cached[alg];
    }
    const cryptoKey = await jwkToKey({ ...jwk, alg });
    if (freeze)
        Object.freeze(key);
    if (!cached) {
        cache$1.set(key, { [alg]: cryptoKey });
    }
    else {
        cached[alg] = cryptoKey;
    }
    return cryptoKey;
};
const handleKeyObject = (keyObject, alg) => {
    cache$1 ||= new WeakMap();
    let cached = cache$1.get(keyObject);
    if (cached?.[alg]) {
        return cached[alg];
    }
    const isPublic = keyObject.type === 'public';
    const extractable = isPublic ? true : false;
    let cryptoKey;
    if (keyObject.asymmetricKeyType === 'x25519') {
        switch (alg) {
            case 'ECDH-ES':
            case 'ECDH-ES+A128KW':
            case 'ECDH-ES+A192KW':
            case 'ECDH-ES+A256KW':
                break;
            default:
                throw new TypeError(unusableForAlg);
        }
        cryptoKey = keyObject.toCryptoKey(keyObject.asymmetricKeyType, extractable, isPublic ? [] : ['deriveBits']);
    }
    if (keyObject.asymmetricKeyType === 'ed25519') {
        if (alg !== 'EdDSA' && alg !== 'Ed25519') {
            throw new TypeError(unusableForAlg);
        }
        cryptoKey = keyObject.toCryptoKey(keyObject.asymmetricKeyType, extractable, [
            isPublic ? 'verify' : 'sign',
        ]);
    }
    switch (keyObject.asymmetricKeyType) {
        case 'ml-dsa-44':
        case 'ml-dsa-65':
        case 'ml-dsa-87': {
            if (alg !== keyObject.asymmetricKeyType.toUpperCase()) {
                throw new TypeError(unusableForAlg);
            }
            cryptoKey = keyObject.toCryptoKey(keyObject.asymmetricKeyType, extractable, [
                isPublic ? 'verify' : 'sign',
            ]);
        }
    }
    if (keyObject.asymmetricKeyType === 'rsa') {
        let hash;
        switch (alg) {
            case 'RSA-OAEP':
                hash = 'SHA-1';
                break;
            case 'RS256':
            case 'PS256':
            case 'RSA-OAEP-256':
                hash = 'SHA-256';
                break;
            case 'RS384':
            case 'PS384':
            case 'RSA-OAEP-384':
                hash = 'SHA-384';
                break;
            case 'RS512':
            case 'PS512':
            case 'RSA-OAEP-512':
                hash = 'SHA-512';
                break;
            default:
                throw new TypeError(unusableForAlg);
        }
        if (alg.startsWith('RSA-OAEP')) {
            return keyObject.toCryptoKey({
                name: 'RSA-OAEP',
                hash,
            }, extractable, isPublic ? ['encrypt'] : ['decrypt']);
        }
        cryptoKey = keyObject.toCryptoKey({
            name: alg.startsWith('PS') ? 'RSA-PSS' : 'RSASSA-PKCS1-v1_5',
            hash,
        }, extractable, [isPublic ? 'verify' : 'sign']);
    }
    if (keyObject.asymmetricKeyType === 'ec') {
        const nist = new Map([
            ['prime256v1', 'P-256'],
            ['secp384r1', 'P-384'],
            ['secp521r1', 'P-521'],
        ]);
        const namedCurve = nist.get(keyObject.asymmetricKeyDetails?.namedCurve);
        if (!namedCurve) {
            throw new TypeError(unusableForAlg);
        }
        const expectedCurve = { ES256: 'P-256', ES384: 'P-384', ES512: 'P-521' };
        if (expectedCurve[alg] && namedCurve === expectedCurve[alg]) {
            cryptoKey = keyObject.toCryptoKey({
                name: 'ECDSA',
                namedCurve,
            }, extractable, [isPublic ? 'verify' : 'sign']);
        }
        if (alg.startsWith('ECDH-ES')) {
            cryptoKey = keyObject.toCryptoKey({
                name: 'ECDH',
                namedCurve,
            }, extractable, isPublic ? [] : ['deriveBits']);
        }
    }
    if (!cryptoKey) {
        throw new TypeError(unusableForAlg);
    }
    if (!cached) {
        cache$1.set(keyObject, { [alg]: cryptoKey });
    }
    else {
        cached[alg] = cryptoKey;
    }
    return cryptoKey;
};
async function normalizeKey(key, alg) {
    if (key instanceof Uint8Array) {
        return key;
    }
    if (isCryptoKey(key)) {
        return key;
    }
    if (isKeyObject(key)) {
        if (key.type === 'secret') {
            return key.export();
        }
        if ('toCryptoKey' in key && typeof key.toCryptoKey === 'function') {
            try {
                return handleKeyObject(key, alg);
            }
            catch (err) {
                if (err instanceof TypeError) {
                    throw err;
                }
            }
        }
        let jwk = key.export({ format: 'jwk' });
        return handleJWK(key, jwk, alg);
    }
    if (isJWK(key)) {
        if (key.k) {
            return decode(key.k);
        }
        return handleJWK(key, key, alg, true);
    }
    throw new Error('unreachable');
}

async function importJWK(jwk, alg, options) {
    if (!isObject(jwk)) {
        throw new TypeError('JWK must be an object');
    }
    let ext;
    alg ??= jwk.alg;
    ext ??= options?.extractable ?? jwk.ext;
    switch (jwk.kty) {
        case 'oct':
            if (typeof jwk.k !== 'string' || !jwk.k) {
                throw new TypeError('missing "k" (Key Value) Parameter value');
            }
            return decode(jwk.k);
        case 'RSA':
            if ('oth' in jwk && jwk.oth !== undefined) {
                throw new JOSENotSupported('RSA JWK "oth" (Other Primes Info) Parameter value is not supported');
            }
            return jwkToKey({ ...jwk, alg, ext });
        case 'AKP': {
            if (typeof jwk.alg !== 'string' || !jwk.alg) {
                throw new TypeError('missing "alg" (Algorithm) Parameter value');
            }
            if (alg !== undefined && alg !== jwk.alg) {
                throw new TypeError('JWK alg and alg option value mismatch');
            }
            return jwkToKey({ ...jwk, ext });
        }
        case 'EC':
        case 'OKP':
            return jwkToKey({ ...jwk, alg, ext });
        default:
            throw new JOSENotSupported('Unsupported "kty" (Key Type) Parameter value');
    }
}

function validateCrit(Err, recognizedDefault, recognizedOption, protectedHeader, joseHeader) {
    if (joseHeader.crit !== undefined && protectedHeader?.crit === undefined) {
        throw new Err('"crit" (Critical) Header Parameter MUST be integrity protected');
    }
    if (!protectedHeader || protectedHeader.crit === undefined) {
        return new Set();
    }
    if (!Array.isArray(protectedHeader.crit) ||
        protectedHeader.crit.length === 0 ||
        protectedHeader.crit.some((input) => typeof input !== 'string' || input.length === 0)) {
        throw new Err('"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present');
    }
    let recognized;
    if (recognizedOption !== undefined) {
        recognized = new Map([...Object.entries(recognizedOption), ...recognizedDefault.entries()]);
    }
    else {
        recognized = recognizedDefault;
    }
    for (const parameter of protectedHeader.crit) {
        if (!recognized.has(parameter)) {
            throw new JOSENotSupported(`Extension Header Parameter "${parameter}" is not recognized`);
        }
        if (joseHeader[parameter] === undefined) {
            throw new Err(`Extension Header Parameter "${parameter}" is missing`);
        }
        if (recognized.get(parameter) && protectedHeader[parameter] === undefined) {
            throw new Err(`Extension Header Parameter "${parameter}" MUST be integrity protected`);
        }
    }
    return new Set(protectedHeader.crit);
}

function validateAlgorithms(option, algorithms) {
    if (algorithms !== undefined &&
        (!Array.isArray(algorithms) || algorithms.some((s) => typeof s !== 'string'))) {
        throw new TypeError(`"${option}" option must be an array of strings`);
    }
    if (!algorithms) {
        return undefined;
    }
    return new Set(algorithms);
}

const tag = (key) => key?.[Symbol.toStringTag];
const jwkMatchesOp = (alg, key, usage) => {
    if (key.use !== undefined) {
        let expected;
        switch (usage) {
            case 'sign':
            case 'verify':
                expected = 'sig';
                break;
            case 'encrypt':
            case 'decrypt':
                expected = 'enc';
                break;
        }
        if (key.use !== expected) {
            throw new TypeError(`Invalid key for this operation, its "use" must be "${expected}" when present`);
        }
    }
    if (key.alg !== undefined && key.alg !== alg) {
        throw new TypeError(`Invalid key for this operation, its "alg" must be "${alg}" when present`);
    }
    if (Array.isArray(key.key_ops)) {
        let expectedKeyOp;
        switch (true) {
            case usage === 'sign' || usage === 'verify':
            case alg === 'dir':
            case alg.includes('CBC-HS'):
                expectedKeyOp = usage;
                break;
            case alg.startsWith('PBES2'):
                expectedKeyOp = 'deriveBits';
                break;
            case /^A\d{3}(?:GCM)?(?:KW)?$/.test(alg):
                if (!alg.includes('GCM') && alg.endsWith('KW')) {
                    expectedKeyOp = usage === 'encrypt' ? 'wrapKey' : 'unwrapKey';
                }
                else {
                    expectedKeyOp = usage;
                }
                break;
            case usage === 'encrypt' && alg.startsWith('RSA'):
                expectedKeyOp = 'wrapKey';
                break;
            case usage === 'decrypt':
                expectedKeyOp = alg.startsWith('RSA') ? 'unwrapKey' : 'deriveBits';
                break;
        }
        if (expectedKeyOp && key.key_ops?.includes?.(expectedKeyOp) === false) {
            throw new TypeError(`Invalid key for this operation, its "key_ops" must include "${expectedKeyOp}" when present`);
        }
    }
    return true;
};
const symmetricTypeCheck = (alg, key, usage) => {
    if (key instanceof Uint8Array)
        return;
    if (isJWK(key)) {
        if (isSecretJWK(key) && jwkMatchesOp(alg, key, usage))
            return;
        throw new TypeError(`JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present`);
    }
    if (!isKeyLike(key)) {
        throw new TypeError(withAlg(alg, key, 'CryptoKey', 'KeyObject', 'JSON Web Key', 'Uint8Array'));
    }
    if (key.type !== 'secret') {
        throw new TypeError(`${tag(key)} instances for symmetric algorithms must be of type "secret"`);
    }
};
const asymmetricTypeCheck = (alg, key, usage) => {
    if (isJWK(key)) {
        switch (usage) {
            case 'decrypt':
            case 'sign':
                if (isPrivateJWK(key) && jwkMatchesOp(alg, key, usage))
                    return;
                throw new TypeError(`JSON Web Key for this operation must be a private JWK`);
            case 'encrypt':
            case 'verify':
                if (isPublicJWK(key) && jwkMatchesOp(alg, key, usage))
                    return;
                throw new TypeError(`JSON Web Key for this operation must be a public JWK`);
        }
    }
    if (!isKeyLike(key)) {
        throw new TypeError(withAlg(alg, key, 'CryptoKey', 'KeyObject', 'JSON Web Key'));
    }
    if (key.type === 'secret') {
        throw new TypeError(`${tag(key)} instances for asymmetric algorithms must not be of type "secret"`);
    }
    if (key.type === 'public') {
        switch (usage) {
            case 'sign':
                throw new TypeError(`${tag(key)} instances for asymmetric algorithm signing must be of type "private"`);
            case 'decrypt':
                throw new TypeError(`${tag(key)} instances for asymmetric algorithm decryption must be of type "private"`);
        }
    }
    if (key.type === 'private') {
        switch (usage) {
            case 'verify':
                throw new TypeError(`${tag(key)} instances for asymmetric algorithm verifying must be of type "public"`);
            case 'encrypt':
                throw new TypeError(`${tag(key)} instances for asymmetric algorithm encryption must be of type "public"`);
        }
    }
};
function checkKeyType(alg, key, usage) {
    switch (alg.substring(0, 2)) {
        case 'A1':
        case 'A2':
        case 'di':
        case 'HS':
        case 'PB':
            symmetricTypeCheck(alg, key, usage);
            break;
        default:
            asymmetricTypeCheck(alg, key, usage);
    }
}

async function flattenedVerify(jws, key, options) {
    if (!isObject(jws)) {
        throw new JWSInvalid('Flattened JWS must be an object');
    }
    if (jws.protected === undefined && jws.header === undefined) {
        throw new JWSInvalid('Flattened JWS must have either of the "protected" or "header" members');
    }
    if (jws.protected !== undefined && typeof jws.protected !== 'string') {
        throw new JWSInvalid('JWS Protected Header incorrect type');
    }
    if (jws.payload === undefined) {
        throw new JWSInvalid('JWS Payload missing');
    }
    if (typeof jws.signature !== 'string') {
        throw new JWSInvalid('JWS Signature missing or incorrect type');
    }
    if (jws.header !== undefined && !isObject(jws.header)) {
        throw new JWSInvalid('JWS Unprotected Header incorrect type');
    }
    let parsedProt = {};
    if (jws.protected) {
        try {
            const protectedHeader = decode(jws.protected);
            parsedProt = JSON.parse(decoder.decode(protectedHeader));
        }
        catch {
            throw new JWSInvalid('JWS Protected Header is invalid');
        }
    }
    if (!isDisjoint(parsedProt, jws.header)) {
        throw new JWSInvalid('JWS Protected and JWS Unprotected Header Parameter names must be disjoint');
    }
    const joseHeader = {
        ...parsedProt,
        ...jws.header,
    };
    const extensions = validateCrit(JWSInvalid, new Map([['b64', true]]), options?.crit, parsedProt, joseHeader);
    let b64 = true;
    if (extensions.has('b64')) {
        b64 = parsedProt.b64;
        if (typeof b64 !== 'boolean') {
            throw new JWSInvalid('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
        }
    }
    const { alg } = joseHeader;
    if (typeof alg !== 'string' || !alg) {
        throw new JWSInvalid('JWS "alg" (Algorithm) Header Parameter missing or invalid');
    }
    const algorithms = options && validateAlgorithms('algorithms', options.algorithms);
    if (algorithms && !algorithms.has(alg)) {
        throw new JOSEAlgNotAllowed('"alg" (Algorithm) Header Parameter value not allowed');
    }
    if (b64) {
        if (typeof jws.payload !== 'string') {
            throw new JWSInvalid('JWS Payload must be a string');
        }
    }
    else if (typeof jws.payload !== 'string' && !(jws.payload instanceof Uint8Array)) {
        throw new JWSInvalid('JWS Payload must be a string or an Uint8Array instance');
    }
    let resolvedKey = false;
    if (typeof key === 'function') {
        key = await key(parsedProt, jws);
        resolvedKey = true;
    }
    checkKeyType(alg, key, 'verify');
    const data = concat(jws.protected !== undefined ? encode(jws.protected) : new Uint8Array(), encode('.'), typeof jws.payload === 'string'
        ? b64
            ? encode(jws.payload)
            : encoder.encode(jws.payload)
        : jws.payload);
    const signature = decodeBase64url(jws.signature, 'signature', JWSInvalid);
    const k = await normalizeKey(key, alg);
    const verified = await verify(alg, k, signature, data);
    if (!verified) {
        throw new JWSSignatureVerificationFailed();
    }
    let payload;
    if (b64) {
        payload = decodeBase64url(jws.payload, 'payload', JWSInvalid);
    }
    else if (typeof jws.payload === 'string') {
        payload = encoder.encode(jws.payload);
    }
    else {
        payload = jws.payload;
    }
    const result = { payload };
    if (jws.protected !== undefined) {
        result.protectedHeader = parsedProt;
    }
    if (jws.header !== undefined) {
        result.unprotectedHeader = jws.header;
    }
    if (resolvedKey) {
        return { ...result, key: k };
    }
    return result;
}

async function compactVerify(jws, key, options) {
    if (jws instanceof Uint8Array) {
        jws = decoder.decode(jws);
    }
    if (typeof jws !== 'string') {
        throw new JWSInvalid('Compact JWS must be a string or Uint8Array');
    }
    const { 0: protectedHeader, 1: payload, 2: signature, length } = jws.split('.');
    if (length !== 3) {
        throw new JWSInvalid('Invalid Compact JWS');
    }
    const verified = await flattenedVerify({ payload, protected: protectedHeader, signature }, key, options);
    const result = { payload: verified.payload, protectedHeader: verified.protectedHeader };
    if (typeof key === 'function') {
        return { ...result, key: verified.key };
    }
    return result;
}

const epoch = (date) => Math.floor(date.getTime() / 1000);
const minute = 60;
const hour = minute * 60;
const day = hour * 24;
const week = day * 7;
const year = day * 365.25;
const REGEX = /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i;
function secs(str) {
    const matched = REGEX.exec(str);
    if (!matched || (matched[4] && matched[1])) {
        throw new TypeError('Invalid time period format');
    }
    const value = parseFloat(matched[2]);
    const unit = matched[3].toLowerCase();
    let numericDate;
    switch (unit) {
        case 'sec':
        case 'secs':
        case 'second':
        case 'seconds':
        case 's':
            numericDate = Math.round(value);
            break;
        case 'minute':
        case 'minutes':
        case 'min':
        case 'mins':
        case 'm':
            numericDate = Math.round(value * minute);
            break;
        case 'hour':
        case 'hours':
        case 'hr':
        case 'hrs':
        case 'h':
            numericDate = Math.round(value * hour);
            break;
        case 'day':
        case 'days':
        case 'd':
            numericDate = Math.round(value * day);
            break;
        case 'week':
        case 'weeks':
        case 'w':
            numericDate = Math.round(value * week);
            break;
        default:
            numericDate = Math.round(value * year);
            break;
    }
    if (matched[1] === '-' || matched[4] === 'ago') {
        return -numericDate;
    }
    return numericDate;
}
const normalizeTyp = (value) => {
    if (value.includes('/')) {
        return value.toLowerCase();
    }
    return `application/${value.toLowerCase()}`;
};
const checkAudiencePresence = (audPayload, audOption) => {
    if (typeof audPayload === 'string') {
        return audOption.includes(audPayload);
    }
    if (Array.isArray(audPayload)) {
        return audOption.some(Set.prototype.has.bind(new Set(audPayload)));
    }
    return false;
};
function validateClaimsSet(protectedHeader, encodedPayload, options = {}) {
    let payload;
    try {
        payload = JSON.parse(decoder.decode(encodedPayload));
    }
    catch {
    }
    if (!isObject(payload)) {
        throw new JWTInvalid('JWT Claims Set must be a top-level JSON object');
    }
    const { typ } = options;
    if (typ &&
        (typeof protectedHeader.typ !== 'string' ||
            normalizeTyp(protectedHeader.typ) !== normalizeTyp(typ))) {
        throw new JWTClaimValidationFailed('unexpected "typ" JWT header value', payload, 'typ', 'check_failed');
    }
    const { requiredClaims = [], issuer, subject, audience, maxTokenAge } = options;
    const presenceCheck = [...requiredClaims];
    if (maxTokenAge !== undefined)
        presenceCheck.push('iat');
    if (audience !== undefined)
        presenceCheck.push('aud');
    if (subject !== undefined)
        presenceCheck.push('sub');
    if (issuer !== undefined)
        presenceCheck.push('iss');
    for (const claim of new Set(presenceCheck.reverse())) {
        if (!(claim in payload)) {
            throw new JWTClaimValidationFailed(`missing required "${claim}" claim`, payload, claim, 'missing');
        }
    }
    if (issuer &&
        !(Array.isArray(issuer) ? issuer : [issuer]).includes(payload.iss)) {
        throw new JWTClaimValidationFailed('unexpected "iss" claim value', payload, 'iss', 'check_failed');
    }
    if (subject && payload.sub !== subject) {
        throw new JWTClaimValidationFailed('unexpected "sub" claim value', payload, 'sub', 'check_failed');
    }
    if (audience &&
        !checkAudiencePresence(payload.aud, typeof audience === 'string' ? [audience] : audience)) {
        throw new JWTClaimValidationFailed('unexpected "aud" claim value', payload, 'aud', 'check_failed');
    }
    let tolerance;
    switch (typeof options.clockTolerance) {
        case 'string':
            tolerance = secs(options.clockTolerance);
            break;
        case 'number':
            tolerance = options.clockTolerance;
            break;
        case 'undefined':
            tolerance = 0;
            break;
        default:
            throw new TypeError('Invalid clockTolerance option type');
    }
    const { currentDate } = options;
    const now = epoch(currentDate || new Date());
    if ((payload.iat !== undefined || maxTokenAge) && typeof payload.iat !== 'number') {
        throw new JWTClaimValidationFailed('"iat" claim must be a number', payload, 'iat', 'invalid');
    }
    if (payload.nbf !== undefined) {
        if (typeof payload.nbf !== 'number') {
            throw new JWTClaimValidationFailed('"nbf" claim must be a number', payload, 'nbf', 'invalid');
        }
        if (payload.nbf > now + tolerance) {
            throw new JWTClaimValidationFailed('"nbf" claim timestamp check failed', payload, 'nbf', 'check_failed');
        }
    }
    if (payload.exp !== undefined) {
        if (typeof payload.exp !== 'number') {
            throw new JWTClaimValidationFailed('"exp" claim must be a number', payload, 'exp', 'invalid');
        }
        if (payload.exp <= now - tolerance) {
            throw new JWTExpired('"exp" claim timestamp check failed', payload, 'exp', 'check_failed');
        }
    }
    if (maxTokenAge) {
        const age = now - payload.iat;
        const max = typeof maxTokenAge === 'number' ? maxTokenAge : secs(maxTokenAge);
        if (age - tolerance > max) {
            throw new JWTExpired('"iat" claim timestamp check failed (too far in the past)', payload, 'iat', 'check_failed');
        }
        if (age < 0 - tolerance) {
            throw new JWTClaimValidationFailed('"iat" claim timestamp check failed (it should be in the past)', payload, 'iat', 'check_failed');
        }
    }
    return payload;
}

async function jwtVerify(jwt, key, options) {
    const verified = await compactVerify(jwt, key, options);
    if (verified.protectedHeader.crit?.includes('b64') && verified.protectedHeader.b64 === false) {
        throw new JWTInvalid('JWTs MUST NOT use unencoded payload');
    }
    const payload = validateClaimsSet(verified.protectedHeader, verified.payload, options);
    const result = { payload, protectedHeader: verified.protectedHeader };
    if (typeof key === 'function') {
        return { ...result, key: verified.key };
    }
    return result;
}

function getKtyFromAlg(alg) {
    switch (typeof alg === 'string' && alg.slice(0, 2)) {
        case 'RS':
        case 'PS':
            return 'RSA';
        case 'ES':
            return 'EC';
        case 'Ed':
            return 'OKP';
        case 'ML':
            return 'AKP';
        default:
            throw new JOSENotSupported('Unsupported "alg" value for a JSON Web Key Set');
    }
}
function isJWKSLike(jwks) {
    return (jwks &&
        typeof jwks === 'object' &&
        Array.isArray(jwks.keys) &&
        jwks.keys.every(isJWKLike));
}
function isJWKLike(key) {
    return isObject(key);
}
class LocalJWKSet {
    #jwks;
    #cached = new WeakMap();
    constructor(jwks) {
        if (!isJWKSLike(jwks)) {
            throw new JWKSInvalid('JSON Web Key Set malformed');
        }
        this.#jwks = structuredClone(jwks);
    }
    jwks() {
        return this.#jwks;
    }
    async getKey(protectedHeader, token) {
        const { alg, kid } = { ...protectedHeader, ...token?.header };
        const kty = getKtyFromAlg(alg);
        const candidates = this.#jwks.keys.filter((jwk) => {
            let candidate = kty === jwk.kty;
            if (candidate && typeof kid === 'string') {
                candidate = kid === jwk.kid;
            }
            if (candidate && (typeof jwk.alg === 'string' || kty === 'AKP')) {
                candidate = alg === jwk.alg;
            }
            if (candidate && typeof jwk.use === 'string') {
                candidate = jwk.use === 'sig';
            }
            if (candidate && Array.isArray(jwk.key_ops)) {
                candidate = jwk.key_ops.includes('verify');
            }
            if (candidate) {
                switch (alg) {
                    case 'ES256':
                        candidate = jwk.crv === 'P-256';
                        break;
                    case 'ES384':
                        candidate = jwk.crv === 'P-384';
                        break;
                    case 'ES512':
                        candidate = jwk.crv === 'P-521';
                        break;
                    case 'Ed25519':
                    case 'EdDSA':
                        candidate = jwk.crv === 'Ed25519';
                        break;
                }
            }
            return candidate;
        });
        const { 0: jwk, length } = candidates;
        if (length === 0) {
            throw new JWKSNoMatchingKey();
        }
        if (length !== 1) {
            const error = new JWKSMultipleMatchingKeys();
            const _cached = this.#cached;
            error[Symbol.asyncIterator] = async function* () {
                for (const jwk of candidates) {
                    try {
                        yield await importWithAlgCache(_cached, jwk, alg);
                    }
                    catch { }
                }
            };
            throw error;
        }
        return importWithAlgCache(this.#cached, jwk, alg);
    }
}
async function importWithAlgCache(cache, jwk, alg) {
    const cached = cache.get(jwk) || cache.set(jwk, {}).get(jwk);
    if (cached[alg] === undefined) {
        const key = await importJWK({ ...jwk, ext: true }, alg);
        if (key instanceof Uint8Array || key.type !== 'public') {
            throw new JWKSInvalid('JSON Web Key Set members must be public keys');
        }
        cached[alg] = key;
    }
    return cached[alg];
}
function createLocalJWKSet(jwks) {
    const set = new LocalJWKSet(jwks);
    const localJWKSet = async (protectedHeader, token) => set.getKey(protectedHeader, token);
    Object.defineProperties(localJWKSet, {
        jwks: {
            value: () => structuredClone(set.jwks()),
            enumerable: false,
            configurable: false,
            writable: false,
        },
    });
    return localJWKSet;
}

function isCloudflareWorkers() {
    return (typeof WebSocketPair !== 'undefined' ||
        (typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers') ||
        (typeof EdgeRuntime !== 'undefined' && EdgeRuntime === 'vercel'));
}
let USER_AGENT;
if (typeof navigator === 'undefined' || !navigator.userAgent?.startsWith?.('Mozilla/5.0 ')) {
    const NAME = 'jose';
    const VERSION = 'v6.2.3';
    USER_AGENT = `${NAME}/${VERSION}`;
}
const customFetch = Symbol();
async function fetchJwks(url, headers, signal, fetchImpl = fetch) {
    const response = await fetchImpl(url, {
        method: 'GET',
        signal,
        redirect: 'manual',
        headers,
    }).catch((err) => {
        if (err.name === 'TimeoutError') {
            throw new JWKSTimeout();
        }
        throw err;
    });
    if (response.status !== 200) {
        throw new JOSEError('Expected 200 OK from the JSON Web Key Set HTTP response');
    }
    try {
        return await response.json();
    }
    catch {
        throw new JOSEError('Failed to parse the JSON Web Key Set HTTP response as JSON');
    }
}
const jwksCache$1 = Symbol();
function isFreshJwksCache(input, cacheMaxAge) {
    if (typeof input !== 'object' || input === null) {
        return false;
    }
    if (!('uat' in input) || typeof input.uat !== 'number' || Date.now() - input.uat >= cacheMaxAge) {
        return false;
    }
    if (!('jwks' in input) ||
        !isObject(input.jwks) ||
        !Array.isArray(input.jwks.keys) ||
        !Array.prototype.every.call(input.jwks.keys, isObject)) {
        return false;
    }
    return true;
}
class RemoteJWKSet {
    #url;
    #timeoutDuration;
    #cooldownDuration;
    #cacheMaxAge;
    #jwksTimestamp;
    #pendingFetch;
    #headers;
    #customFetch;
    #local;
    #cache;
    constructor(url, options) {
        if (!(url instanceof URL)) {
            throw new TypeError('url must be an instance of URL');
        }
        this.#url = new URL(url.href);
        this.#timeoutDuration =
            typeof options?.timeoutDuration === 'number' ? options?.timeoutDuration : 5000;
        this.#cooldownDuration =
            typeof options?.cooldownDuration === 'number' ? options?.cooldownDuration : 30000;
        this.#cacheMaxAge = typeof options?.cacheMaxAge === 'number' ? options?.cacheMaxAge : 600000;
        this.#headers = new Headers(options?.headers);
        if (USER_AGENT && !this.#headers.has('User-Agent')) {
            this.#headers.set('User-Agent', USER_AGENT);
        }
        if (!this.#headers.has('accept')) {
            this.#headers.set('accept', 'application/json');
            this.#headers.append('accept', 'application/jwk-set+json');
        }
        this.#customFetch = options?.[customFetch];
        if (options?.[jwksCache$1] !== undefined) {
            this.#cache = options?.[jwksCache$1];
            if (isFreshJwksCache(options?.[jwksCache$1], this.#cacheMaxAge)) {
                this.#jwksTimestamp = this.#cache.uat;
                this.#local = createLocalJWKSet(this.#cache.jwks);
            }
        }
    }
    pendingFetch() {
        return !!this.#pendingFetch;
    }
    coolingDown() {
        return typeof this.#jwksTimestamp === 'number'
            ? Date.now() < this.#jwksTimestamp + this.#cooldownDuration
            : false;
    }
    fresh() {
        return typeof this.#jwksTimestamp === 'number'
            ? Date.now() < this.#jwksTimestamp + this.#cacheMaxAge
            : false;
    }
    jwks() {
        return this.#local?.jwks();
    }
    async getKey(protectedHeader, token) {
        if (!this.#local || !this.fresh()) {
            await this.reload();
        }
        try {
            return await this.#local(protectedHeader, token);
        }
        catch (err) {
            if (err instanceof JWKSNoMatchingKey) {
                if (this.coolingDown() === false) {
                    await this.reload();
                    return this.#local(protectedHeader, token);
                }
            }
            throw err;
        }
    }
    async reload() {
        if (this.#pendingFetch && isCloudflareWorkers()) {
            this.#pendingFetch = undefined;
        }
        this.#pendingFetch ||= fetchJwks(this.#url.href, this.#headers, AbortSignal.timeout(this.#timeoutDuration), this.#customFetch)
            .then((json) => {
            this.#local = createLocalJWKSet(json);
            if (this.#cache) {
                this.#cache.uat = Date.now();
                this.#cache.jwks = json;
            }
            this.#jwksTimestamp = Date.now();
            this.#pendingFetch = undefined;
        })
            .catch((err) => {
            this.#pendingFetch = undefined;
            throw err;
        });
        await this.#pendingFetch;
    }
}
function createRemoteJWKSet(url, options) {
    const set = new RemoteJWKSet(url, options);
    const remoteJWKSet = async (protectedHeader, token) => set.getKey(protectedHeader, token);
    Object.defineProperties(remoteJWKSet, {
        coolingDown: {
            get: () => set.coolingDown(),
            enumerable: true,
            configurable: false,
        },
        fresh: {
            get: () => set.fresh(),
            enumerable: true,
            configurable: false,
        },
        reload: {
            value: () => set.reload(),
            enumerable: true,
            configurable: false,
            writable: false,
        },
        reloading: {
            get: () => set.pendingFetch(),
            enumerable: true,
            configurable: false,
        },
        jwks: {
            value: () => set.jwks(),
            enumerable: true,
            configurable: false,
            writable: false,
        },
    });
    return remoteJWKSet;
}

function decodeJwt(jwt) {
    if (typeof jwt !== 'string')
        throw new JWTInvalid('JWTs must use Compact JWS serialization, JWT must be a string');
    const { 1: payload, length } = jwt.split('.');
    if (length === 5)
        throw new JWTInvalid('Only JWTs using Compact JWS serialization can be decoded');
    if (length !== 3)
        throw new JWTInvalid('Invalid JWT');
    if (!payload)
        throw new JWTInvalid('JWTs must contain a payload');
    let decoded;
    try {
        decoded = decode(payload);
    }
    catch {
        throw new JWTInvalid('Failed to base64url decode the payload');
    }
    let result;
    try {
        result = JSON.parse(decoder.decode(decoded));
    }
    catch {
        throw new JWTInvalid('Failed to parse the decoded payload as JSON');
    }
    if (!isObject(result))
        throw new JWTInvalid('Invalid JWT Claims Set');
    return result;
}

function sanitizeSlug(slug) {
  const sanitized = String(slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_');
  if (!sanitized) throw new Error('无效的渠道 slug');
  return sanitized;
}

function commentTableName(slug) {
  return `comments_${sanitizeSlug(slug)}`;
}

async function tableExists(database, slug) {
  const table = commentTableName(slug);
  const result = await database.raw(
    'SELECT to_regclass(?) IS NOT NULL AS exists',
    [table],
  );
  return Boolean(result.rows?.[0]?.exists);
}

async function createCommentTable(database, slug) {
  const table = commentTableName(slug);
  await database.raw(`
    CREATE TABLE IF NOT EXISTS "${table}" (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES comment_users(id) ON DELETE CASCADE,
      rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 10),
      content TEXT NOT NULL,
      media_links JSONB NOT NULL DEFAULT '[]',
      likes INTEGER NOT NULL DEFAULT 0,
      lang VARCHAR(8),
      status VARCHAR(16) NOT NULL DEFAULT 'published',
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  // 老表迁移：补 likes / lang 列
  await database.raw(
    `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS likes INTEGER NOT NULL DEFAULT 0`,
  );
  await database.raw(
    `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS lang VARCHAR(8)`,
  );
  await database.raw(
    `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'published'`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_product_lang_idx" ON "${table}" (product_id, lang)`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_date_created_idx" ON "${table}" (date_created DESC)`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_status_date_idx" ON "${table}" (status, date_created DESC)`,
  );
}

async function dropCommentTable(database, slug) {
  const table = commentTableName(slug);
  await database.raw(`DROP TABLE IF EXISTS "${table}" CASCADE`);
}

async function bootstrapExistingChannels(database) {
  // createCommentTable 全部是幂等语句（IF NOT EXISTS / ADD COLUMN IF NOT EXISTS），
  // 直接对所有渠道调用即可同时完成「建表」与「老表补列/补索引」。
  const rows = await database('channels').select('slug');
  for (const row of rows) {
    await createCommentTable(database, row.slug);
  }
}

async function deleteCommentsByUserId(database, userId) {
  const channels = await database('channels').select('slug');
  for (const { slug } of channels) {
    if (!(await tableExists(database, slug))) continue;
    const table = commentTableName(slug);
    await database.raw(`DELETE FROM "${table}" WHERE user_id = ?`, [userId]);
  }
}

async function deleteCommentsByProductId(database, productId) {
  const channels = await database('channels').select('slug');
  for (const { slug } of channels) {
    if (!(await tableExists(database, slug))) continue;
    const table = commentTableName(slug);
    await database.raw(`DELETE FROM "${table}" WHERE product_id = ?`, [productId]);
  }
}

async function ensureChannelTable(database, slug) {
  const channel = await database('channels').where({ slug }).first();
  if (!channel) {
    throw new Error(`渠道 ${slug} 不存在`);
  }
  // 渠道行已在、表未建（手工建渠道 / 删欧后新建）时自动补表
  await createCommentTable(database, slug);
  return commentTableName(slug);
}

async function getAppSettings(database) {
  const row = await database('app_settings').where({ id: 'default' }).first();
  return row ?? {};
}

const LANG_NAMES = {
  ja: 'Japanese',
  en: 'English',
  zh: 'Chinese',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  pt: 'Portuguese',
  it: 'Italian',
  pl: 'Polish',
  cs: 'Czech',
  hu: 'Hungarian',
  ro: 'Romanian',
  bg: 'Bulgarian',
  sl: 'Slovenian',
  sk: 'Slovak',
  hr: 'Croatian',
  ko: 'Korean',
};

const COMMENT_FALLBACKS = {
  ja: (sku) => `${sku}は使い心地が良く、コスパも十分です。おすすめです。`,
  en: (sku) => `Great experience with ${sku}, good value for money.`,
  zh: (sku) => `关于 ${sku} 的使用体验很好，性价比很高。`,
  de: (sku) => `${sku} überzeugt im Alltag, gutes Preis-Leistungs-Verhältnis.`,
  fr: (sku) => `Très bonne expérience avec ${sku}, excellent rapport qualité-prix.`,
  es: (sku) => `Muy buena experiencia con ${sku}, buena relación calidad-precio.`,
  pt: (sku) => `Ótima experiência com ${sku}, bom custo-benefício.`,
  it: (sku) => `Ottima esperienza con ${sku}, buon rapporto qualità-prezzo.`,
  ko: (sku) => `${sku} 사용감이 좋고 가성비도 만족스럽습니다.`,
};

function commentFallback(sku, lang) {
  const base = String(lang || 'en').split('-')[0];
  const fn = COMMENT_FALLBACKS[base] || COMMENT_FALLBACKS.en;
  return fn(sku);
}

function langName(lang) {
  return LANG_NAMES[lang] || lang || 'English';
}

async function generateComment(database, sku, lang = 'en') {
  const settings = await getAppSettings(database);
  const prompt = (settings.comment_prompt || 'Write a customer review in {lang} for SKU {sku}.')
    .replace(/\{sku\}/g, sku)
    .replace(/\{lang\}/g, langName(lang));

  if (!settings.ai_api_url) {
    return commentFallback(sku, lang);
  }

  const response = await fetch(settings.ai_api_url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(settings.ai_api_key
        ? { Authorization: `Bearer ${settings.ai_api_key}` }
        : {}),
    },
    body: JSON.stringify({
      model: settings.ai_model || 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    return commentFallback(sku, lang);
  }

  const data = await response.json();
  return (
    data.choices?.[0]?.message?.content?.trim() ??
    commentFallback(sku, lang)
  );
}

/** 单条摘要最大字数（含可选百分比如「口感顺滑 92%」） */
const SUMMARY_MAX_LEN = 10;

/**
 * 将 AI 或历史长句压成前台标签用的短短语。
 */
function shortenSummary(text) {
  let s = String(text || '').trim();
  if (!s) return '';

  // 优先取第一个分句，避免整段长文
  s = s.split(/[，,。；;！？!?、\n]/)[0]?.trim() ?? s;
  // 去掉常见套话前缀
  s = s.replace(/^(用户|多数|这款|该产品|本品|整体|总的来说|总体来说)/, '');
  if (s.length > SUMMARY_MAX_LEN) {
    s = s.slice(0, SUMMARY_MAX_LEN);
  }
  return s.trim();
}

const SUMMARY_FALLBACKS = {
  zh: (pct) => [`${pct}% 好评`, '口感顺滑', '续航持久'],
  ja: (pct) => [`${pct}% 好評`, '味が良い', '持続時間'],
  en: (pct) => [`${pct}% positive`, 'Smooth taste', 'Long battery'],
  de: (pct) => [`${pct}% positiv`, 'Guter Geschmack', 'Lange Akku'],
  fr: (pct) => [`${pct}% positif`, 'Bon goût', 'Longue autonomie'],
  es: (pct) => [`${pct}% positivo`, 'Buen sabor', 'Batería duradera'],
};

function summaryFallback(lang, avgScore) {
  const pct = Math.min(99, Math.max(60, Math.round(avgScore * 10)));
  const base = String(lang || 'en').split('-')[0];
  const fn = SUMMARY_FALLBACKS[base] || SUMMARY_FALLBACKS.en;
  return fn(pct);
}

async function generateSummaries(database, avgScore, sampleComments, lang = 'zh') {
  const settings = await getAppSettings(database);
  const fallback = summaryFallback(lang, avgScore);

  if (!settings.ai_api_url) return fallback;

  const langLabel = langName(lang);
  const basePrompt =
    settings.summary_prompt ||
    '根据评论提炼购买标签，每条仅几个字';
  const response = await fetch(settings.ai_api_url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(settings.ai_api_key
        ? { Authorization: `Bearer ${settings.ai_api_key}` }
        : {}),
    },
    body: JSON.stringify({
      model: settings.ai_model || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            '你是电商口碑标签生成器。只输出极短标签，禁止完整句子、禁止解释。',
        },
        {
          role: 'user',
          content: `${basePrompt}
语言: ${langLabel}（${lang}）
平均分: ${avgScore}
样本评论:
${sampleComments.join('\n')}

要求：
1. 恰好 3 条 ${langLabel} 标签
2. 每条极短（2-6 个词或汉字），总长度不超过 ${SUMMARY_MAX_LEN} 字符
3. 可带认可度百分比如「Smooth taste 96%」，但不要写长句
4. 只返回 JSON 字符串数组，不要其它文字`,
        },
      ],
    }),
  });

  if (!response.ok) return fallback;

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content ?? '';
  const normalized = normalizeSummaries(content).slice(0, 3);
  return normalized.length ? normalized : fallback;
}

/**
 * 将 AI 返回的内容归一化为「字符串数组」。
 * 兼容：纯字符串数组、对象数组（取对象里的字符串值）、被 ```json 包裹的代码块。
 */
function normalizeSummaries(content) {
  const text = String(content || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (typeof item === 'string') return shortenSummary(item);
        if (item && typeof item === 'object') {
          const val = Object.values(item).find((x) => typeof x === 'string');
          return val ? shortenSummary(val) : '';
        }
        return '';
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

const EMAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.co.jp',
  'icloud.com',
  'me.com',
  'proton.me',
  'live.com',
  'msn.com',
  'aol.com',
  'mail.com',
  'gmx.net',
  'gmx.de',
  'web.de',
  'outlook.de',
  'outlook.fr',
  'ymail.com',
  'rocketmail.com',
  'fastmail.com',
  'tutanota.com',
  'zoho.com',
  'inbox.com',
  'pm.me',
  'protonmail.com',
  'yandex.com',
  'mail.ru',
  'btinternet.com',
  'sky.com',
  'laposte.net',
];

const NAME_PARTS = [
  'alex', 'sam', 'jake', 'luna', 'mia', 'noah', 'emma', 'liam', 'zoe', 'ryan',
  'kate', 'tom', 'amy', 'ben', 'ivy', 'leo', 'nina', 'max', 'ruby', 'jay',
  'chris', 'taylor', 'jordan', 'casey', 'morgan', 'riley', 'avery', 'quinn',
];

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';

function pickChar(pool) {
  return pool[randomInt(pool.length)];
}

function pickRun(pool, min, max) {
  const len = min + randomInt(max - min + 1);
  let out = '';
  for (let i = 0; i < len; i += 1) out += pickChar(pool);
  return out;
}

function pickLetterStartLocal(builder) {
  const local = builder();
  if (/^[a-z]/.test(local)) return local;
  return `${pickChar(LETTERS)}${local}`;
}

function pickName() {
  return NAME_PARTS[randomInt(NAME_PARTS.length)];
}

/** 生成看起来杂乱的假邮箱：多域名、字母数字混排、非统一格式 */
function generateFakeEmail() {
  const domain = EMAIL_DOMAINS[randomInt(EMAIL_DOMAINS.length)];
  const style = randomInt(10);
  const n1 = pickRun(DIGITS, 1, 3);
  const n2 = pickRun(DIGITS, 2, 5);
  const n3 = pickRun(DIGITS, 2, 4);
  const a = pickName();
  const b = pickName();

  let local = pickLetterStartLocal(() => {
    switch (style) {
      case 0:
        return `${pickRun(LETTERS, 4, 9)}${n2}`;
      case 1:
        return `${a}.${b}`;
      case 2:
        return `${a}_${b}${n3}`;
      case 3:
        return `${a}.${b}${n1}`;
      case 4:
        return `${pickRun(LETTERS, 5, 10)}${n2}`;
      case 5:
        return `${a}${n2}${pickRun(LETTERS, 1, 2)}`;
      case 6:
        return `${a}.${pickRun(LETTERS, 2, 4)}.${n3}`;
      case 7:
        return `${n2}${a}`;
      case 8:
        return `${a}+${b}${n1}`;
      default:
        return `${pickRun(LETTERS, 2, 4)}-${b}-${n3}`;
    }
  });

  if (randomInt(4) === 0) {
    local += String(1978 + randomInt(28));
  }

  return `${local}@${domain}`;
}

/** 公开接口返回时脱敏邮箱（首字符 + ***@域名） */
function maskEmailForPublic(email) {
  if (!email || typeof email !== 'string') return null;
  const at = email.indexOf('@');
  if (at <= 0) return 'u***';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain) return 'u***';
  return `${local.slice(0, 1)}***@${domain}`;
}

const MIN_AI_USERS = 250;

function pickRandom$3(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 保证有足够多的 AI 用户供随机分配；不足时自动创建虚拟邮箱用户。
 */
async function ensureAiUserPool(database, minSize = MIN_AI_USERS) {
  let users = await database('comment_users')
    .where({ is_ai_user: true })
    .select('id', 'email');

  if (users.length >= minSize) return users;

  let attempts = 0;
  while (users.length < minSize && attempts < minSize * 3) {
    attempts += 1;
    const email = generateFakeEmail();
    const exists = await database('comment_users').where({ email }).first();
    if (exists) continue;

    try {
      const [created] = await database('comment_users')
        .insert({ email, is_ai_user: true })
        .returning(['id', 'email']);
      if (created) users.push(created);
    } catch {
      // 并发插入冲突时跳过
    }
  }

  return users;
}

/** 从 AI 用户池随机选取，尽量避免与最近几条重复 */
function pickRandomAiUser(users, recentIds = []) {
  if (!users.length) return null;
  if (users.length === 1) return users[0];

  const blocked = new Set(recentIds.filter(Boolean));
  const candidates = users.filter((u) => !blocked.has(u.id));
  return pickRandom$3(candidates.length ? candidates : users);
}

/** 旧版单一欧洲渠道时 AI 评论可随机使用的语言 */
const EU_COMMENT_LANGS = [
  'en',
  'de',
  'fr',
  'es',
  'pt',
  'it',
  'pl',
  'cs',
  'hu',
  'ro',
  'bg',
  'sl',
  'sk',
  'hr',
];

/** 日本市场 10% 非日语时使用的语言池 */
const JP_MINOR_LANGS = ['en', 'de', 'fr', 'es', 'pt', 'it', 'ko', 'zh'];

/** 已知国家码（与前台 urlSegment / Saleor slug 前缀一致） */
const LOCAL_LANG_BY_SEGMENT = {
  jp: 'ja',
  ja: 'ja',
  pl: 'pl',
  hu: 'hu',
  hr: 'hr',
  de: 'de',
  at: 'de',
  bg: 'bg',
  cs: 'cs',
  cz: 'cs',
  ro: 'ro',
  sk: 'sk',
  sl: 'sl',
  si: 'sl',
  it: 'it',
  es: 'es',
  pt: 'pt',
  fr: 'fr',
};

function pickRandom$2(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function isJapanChannel$1(slug) {
  return /jp|japan/i.test(String(slug));
}

function isEuropeChannel(slug) {
  return /^(eu|europe)([-_]|$)/i.test(String(slug).replace(/_market$/i, '').replace(/-market$/i, ''));
}

/**
 * 从渠道 slug 推断本土语：
 * - `hr-market` / `hr_market` → hr
 * - `jp-market` → ja
 * - `global-market` / 未知 → null（调用方当英语）
 */
function localLangFromChannelSlug(slug) {
  const raw = String(slug || '').toLowerCase().trim();
  if (!raw || raw.startsWith('global')) return null;
  if (isEuropeChannel(raw)) return null;

  const segment = raw
    .replace(/_market$/i, '')
    .replace(/-market$/i, '')
    .replace(/_/g, '-');
  if (LOCAL_LANG_BY_SEGMENT[segment]) return LOCAL_LANG_BY_SEGMENT[segment];
  // 未知两字母码：直接当语言码（克罗地亚 hr、希腊 el 等）
  if (/^[a-z]{2}$/.test(segment)) return segment;
  return null;
}

/**
 * 未在「AI 评论渠道」里写 `:lang` 时的随机语言：
 * - 日本 → 90% 日语
 * - `{国}-market` → 80% 本土语 + 20% 英语（加克罗地亚等不必改代码）
 * - 旧 eu-market → 多语言池
 * - global / 其它 → 英语
 *
 * 推荐仍用配置显式写：`hr-market:hr,hr-market:en`（固定双语，不随机）
 */
function pickLangForChannel(slug) {
  if (isJapanChannel$1(slug)) {
    if (Math.random() < 0.9) return 'ja';
    return pickRandom$2(JP_MINOR_LANGS);
  }
  if (isEuropeChannel(slug)) return pickRandom$2(EU_COMMENT_LANGS);

  const local = localLangFromChannelSlug(slug);
  if (local && local !== 'en') {
    return Math.random() < 0.8 ? local : 'en';
  }
  return 'en';
}

function defaultLangForChannel(slug) {
  if (isJapanChannel$1(slug)) return 'ja';
  if (isEuropeChannel(slug)) return 'en';
  return localLangFromChannelSlug(slug) || 'en';
}

function parseJsonArray(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function parseMediaLinks(value) {
  return parseJsonArray(value, []);
}

/** 从 DB 中的 summaries 字段按语言取出标签列表（兼容旧版纯数组） */
function resolveSummariesByLang(value, lang) {
  if (value == null) return [];

  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }

  if (Array.isArray(parsed)) return parsed;

  if (parsed && typeof parsed === 'object') {
    const code = lang ? String(lang).trim() : '';
    const base = code.split('-')[0];
    const list =
      (code && parsed[code]) ||
      (base && parsed[base]) ||
      parsed.en ||
      parsed.zh ||
      Object.values(parsed).find((v) => Array.isArray(v));
    return Array.isArray(list) ? list : [];
  }

  return [];
}

const SLUGS_QUERY = `
  query ProductSlugs($channel: String!, $first: Int!, $after: String) {
    products(channel: $channel, first: $first, after: $after) {
      edges {
        node {
          slug
          name
          description
          thumbnail {
            url
          }
          attributes {
            attribute {
              slug
              name
            }
            values {
              name
              plainText
              boolean
              dateTime
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

/** Saleor attributes → 扁平 specs JSON */
function specsFromAttributes(attributes) {
  const specs = {};
  for (const item of attributes || []) {
    const key = String(item?.attribute?.slug || item?.attribute?.name || '').trim();
    if (!key) continue;
    const values = (item?.values || [])
      .map((value) => {
        if (value?.plainText) return String(value.plainText).trim();
        if (value?.name) return String(value.name).trim();
        if (typeof value?.boolean === 'boolean') return value.boolean;
        if (value?.dateTime) return String(value.dateTime);
        return null;
      })
      .filter((value) => value !== null && value !== '');
    if (!values.length) continue;
    specs[key] = values.length === 1 ? values[0] : values;
  }
  return specs;
}

/** EditorJS / 纯文本 description → 短纯文本 */
function plainDescription(raw) {
  if (!raw) return null;
  const text = String(raw);
  // Saleor description 有时是 EditorJS JSON 字符串
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      const blocks = parsed?.blocks;
      if (Array.isArray(blocks)) {
        return blocks
          .map((block) => block?.data?.text || '')
          .join(' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 2000) || null;
      }
    } catch {
      // fall through
    }
  }
  return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000) || null;
}

const PAGE_SIZE = 100;

function resolveSaleorApiUrl(env) {
  const url = String(env.SALEOR_API_URL || 'https://lynkvape.com/graphql/').trim();
  return url.endsWith('/') ? url : `${url}/`;
}

function resolveSaleorChannels(env, settings) {
  const fromSettings = String(settings?.saleor_channels || '').trim();
  const raw = fromSettings || String(env.SALEOR_CHANNELS || env.SALEOR_CHANNEL || 'eu-market,jp-market').trim();
  return [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))];
}

/** 是否开启 Saleor 自动同步（系统配置优先，其次 .env SALEOR_SYNC_ON_START） */
async function isSaleorSyncEnabled(database, env) {
  const settings = await getAppSettings(database);
  if (settings.saleor_sync_enabled === true) return true;
  if (settings.saleor_sync_enabled === false) return false;
  return env.SALEOR_SYNC_ON_START !== 'false';
}

async function saleorGraphql(apiUrl, query, variables) {
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    throw new Error(`Saleor 请求失败: HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors[0]?.message || 'Saleor GraphQL 错误');
  }
  return json.data;
}

/** 拉取某 Saleor 渠道下全部商品（slug / name / thumbnail） */
async function fetchSaleorProducts(apiUrl, channel) {
  const products = [];
  let after = null;

  while (true) {
    const data = await saleorGraphql(apiUrl, SLUGS_QUERY, {
      channel,
      first: PAGE_SIZE,
      after,
    });
    const connection = data?.products;
    if (!connection) break;

    for (const edge of connection.edges ?? []) {
      const node = edge?.node;
      const slug = String(node?.slug || '').trim();
      if (!slug) continue;
      products.push({
        slug,
        name: node?.name ? String(node.name).trim() : null,
        thumbnail: node?.thumbnail?.url ? String(node.thumbnail.url).trim() : null,
        description: plainDescription(node?.description),
        specs: specsFromAttributes(node?.attributes),
      });
    }

    if (!connection.pageInfo?.hasNextPage) break;
    after = connection.pageInfo.endCursor ?? null;
    if (!after) break;
  }

  return products;
}

/** 拉取某 Saleor 渠道下全部商品 slug（分页） */
async function fetchSaleorProductSlugs(apiUrl, channel) {
  const products = await fetchSaleorProducts(apiUrl, channel);
  return products.map((product) => product.slug);
}

const PRODUCT_CHUNK_SIZE = 100;

/** 批量写入/更新 products（sku / name / thumbnail / description / specs） */
async function upsertProducts(database, products) {
  if (!products.length) return;

  for (let i = 0; i < products.length; i += PRODUCT_CHUNK_SIZE) {
    const chunk = products.slice(i, i + PRODUCT_CHUNK_SIZE);
    const values = [];
    const placeholders = [];
    for (const product of chunk) {
      placeholders.push('(?, ?, ?, ?, ?::jsonb)');
      values.push(
        product.slug,
        product.name,
        product.thumbnail,
        product.description ?? null,
        JSON.stringify(product.specs && typeof product.specs === 'object' ? product.specs : {}),
      );
    }
    await database.raw(
      `INSERT INTO products (sku, name, thumbnail, description, specs) VALUES ${placeholders.join(',')}
       ON CONFLICT (sku) DO UPDATE
         SET name = COALESCE(EXCLUDED.name, products.name),
             thumbnail = COALESCE(EXCLUDED.thumbnail, products.thumbnail),
             description = COALESCE(EXCLUDED.description, products.description),
             specs = CASE
               WHEN EXCLUDED.specs = '{}'::jsonb THEN products.specs
               ELSE EXCLUDED.specs
             END,
             date_updated = NOW()`,
      values,
    );
  }
}

/** 返回已存在的 sku 集合（分块查询） */
async function existingProductSkus(database, skus) {
  const existing = new Set();
  for (let i = 0; i < skus.length; i += PRODUCT_CHUNK_SIZE) {
    const chunk = skus.slice(i, i + PRODUCT_CHUNK_SIZE);
    if (!chunk.length) continue;
    const rows = await database('products').whereIn('sku', chunk).select('sku');
    for (const row of rows) existing.add(row.sku);
  }
  return existing;
}

/**
 * 从 Saleor 同步商品 slug：
 * 1. 写入 products 表（跳过已存在）
 * 2. 将 Saleor 中新出现的 slug 追加到 app_settings.ai_comment_skus（保留原有项，不整表替换）
 */
async function syncSaleorProducts(database, env, logger, options = {}) {
  if (!options.force && !(await isSaleorSyncEnabled(database, env))) {
    return { ok: false, skipped: true, reason: '未开启 Saleor 自动同步（请在系统配置中开启）' };
  }

  const settings = await getAppSettings(database);
  const apiUrl = resolveSaleorApiUrl(env);
  const channels = options.channels?.length
    ? options.channels
    : resolveSaleorChannels(env, settings);

  if (!channels.length) {
    return { ok: false, reason: '未配置 SALEOR_CHANNELS' };
  }

  const slugSet = new Set();
  const productBySlug = new Map();
  const perChannel = {};
  const perChannelSlugs = {};

  for (const channel of channels) {
    try {
      const list = await fetchSaleorProducts(apiUrl, channel);
      perChannel[channel] = list.length;
      perChannelSlugs[channel] = list.map((product) => product.slug);
      for (const product of list) {
        slugSet.add(product.slug);
        if (!productBySlug.has(product.slug) || product.name) {
          productBySlug.set(product.slug, product);
        }
      }
    } catch (error) {
      logger?.error?.(error, `Saleor 渠道 ${channel} 拉取失败`);
      perChannel[channel] = -1;
    }
  }

  const slugs = [...slugSet].sort();
  if (!slugs.length) {
    return {
      ok: false,
      reason: 'Saleor 未返回任何商品 slug（请检查 SALEOR_API_URL / SALEOR_CHANNELS）',
      apiUrl,
      channels,
      perChannel,
    };
  }

  const products = slugs.map(
    (slug) =>
      productBySlug.get(slug) ?? {
        slug,
        name: null,
        thumbnail: null,
        description: null,
        specs: {},
      },
  );
  const existing = await existingProductSkus(database, slugs);
  const createdSkus = slugs.filter((slug) => !existing.has(slug));
  const skipped = slugs.length - createdSkus.length;
  await upsertProducts(database, products);

  const existingAiSkus = parseJsonArray(settings.ai_comment_skus, []);
  const aiSkuSet = new Set(existingAiSkus);
  const appendedAiSkus = [];
  for (const slug of slugs) {
    if (!aiSkuSet.has(slug)) {
      aiSkuSet.add(slug);
      appendedAiSkus.push(slug);
    }
  }
  const mergedAiSkus = [...existingAiSkus, ...appendedAiSkus];

  if (appendedAiSkus.length) {
    await database('app_settings')
      .where({ id: 'default' })
      .update({
        ai_comment_skus: JSON.stringify(mergedAiSkus),
        date_updated: database.fn.now(),
      });
  }

  if (Object.keys(perChannelSlugs).length) {
    await database('app_settings')
      .where({ id: 'default' })
      .update({
        saleor_skus_by_channel: JSON.stringify(perChannelSlugs),
        date_updated: database.fn.now(),
      });
  }

  const result = {
    ok: true,
    apiUrl,
    channels,
    perChannel,
    totalSlugs: slugs.length,
    productsCreated: createdSkus.length,
    productsSkipped: skipped,
    aiCommentSkusAppended: appendedAiSkus.length,
    aiCommentSkusTotal: mergedAiSkus.length,
    slugs,
  };

  logger?.info?.(
    `Saleor 商品同步完成：${slugs.length} 个 slug，新增产品 ${createdSkus.length}，跳过 ${skipped}；AI Comment Skus 追加 ${appendedAiSkus.length} 个`,
  );

  return result;
}

/**
 * 某评论渠道应处理的 SKU：ai_comment_skus ∩ Saleor 该渠道商品。
 * 避免日本渠道给欧洲专属 SKU 生成评论（导致 99 条评论 / 20 个日本商品）。
 */
async function resolveSkusForCommentChannel(database, env, channelSlug) {
  const settings = await getAppSettings(database);
  const aiSkus = parseJsonArray(settings.ai_comment_skus, []);
  if (!aiSkus.length) return [];

  const cachedMap =
    typeof settings.saleor_skus_by_channel === 'string'
      ? (() => {
          try {
            return JSON.parse(settings.saleor_skus_by_channel);
          } catch {
            return null;
          }
        })()
      : settings.saleor_skus_by_channel;
  const cached = Array.isArray(cachedMap?.[channelSlug]) ? cachedMap[channelSlug] : [];
  if (cached.length) {
    const cachedSet = new Set(cached);
    return aiSkus.filter((sku) => cachedSet.has(sku));
  }

  const apiUrl = resolveSaleorApiUrl(env);
  try {
    const saleorSlugs = await fetchSaleorProductSlugs(apiUrl, channelSlug);
    const saleorSet = new Set(saleorSlugs);
    return aiSkus.filter((sku) => saleorSet.has(sku));
  } catch {
    return aiSkus;
  }
}

function pickRandom$1(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** 每个 SKU 稳定目标评论数（2～25），各商品互不相同 */
function targetCommentCountForSku(sku) {
  const seed = hashString(String(sku));
  return 2 + (seed % 24);
}

/**
 * 解析 ai_comment_channel_slug 为渠道列表。
 * 支持：单个 "eu-market"、逗号分隔 "jp-market,eu-market"、
 * 显式语言 "jp-market:ja,eu-market:de"（显式时固定该语言，不随机）。
 */
function parseChannelTargets(raw) {
  if (!raw) return [];
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [slug, langPart] = entry.split(':').map((x) => x.trim());
      const langPinned = Boolean(langPart);
      return {
        slug,
        lang: langPart || defaultLangForChannel(slug),
        langPinned,
      };
    });
}

async function resolveDefaultSlug(database) {
  const first = await database('channels').orderBy('date_created', 'asc').first();
  return first?.slug ?? null;
}

async function countProductComments(database, table, productId) {
  const result = await database.raw(
    `SELECT COUNT(*)::int AS count FROM "${table}" WHERE product_id = ?`,
    [productId],
  );
  return result.rows?.[0]?.count ?? 0;
}

async function insertOneAiComment(
  database,
  table,
  productId,
  sku,
  channelSlug,
  langPinned,
  pinnedLang,
  aiUsers,
  recentUserIds,
) {
  const lang = langPinned ? pinnedLang : pickLangForChannel(channelSlug);
  const content = await generateComment(database, sku, lang);
  const rating = Math.floor(Math.random() * 4) + 7;
  const aiUser = pickRandomAiUser(aiUsers, recentUserIds);
  if (!aiUser) return false;

  recentUserIds.push(aiUser.id);
  if (recentUserIds.length > 5) recentUserIds.shift();

  await database.raw(
    `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, lang)
     VALUES (?, ?, ?, ?, '[]'::jsonb, ?)`,
    [productId, aiUser.id, rating, content, lang],
  );
  return true;
}

async function trimProductComments(database, table, productId, removeCount) {
  if (removeCount <= 0) return 0;
  const result = await database.raw(
    `DELETE FROM "${table}"
     WHERE id IN (
       SELECT id FROM "${table}"
       WHERE product_id = ?
       ORDER BY random()
       LIMIT ?
     )
     RETURNING id`,
    [productId, removeCount],
  );
  return result.rows?.length ?? 0;
}

async function runDailyAiComments(database, logger, env = process.env) {
  const settings = await getAppSettings(database);
  if (!settings.ai_comment_enabled) {
    return { ok: false, generated: 0, reason: 'AI 评论功能未启用' };
  }

  const skus = parseJsonArray(settings.ai_comment_skus);
  if (!skus.length) {
    return { ok: false, generated: 0, reason: '未配置 AI Comment Skus' };
  }

  let targets = parseChannelTargets(settings.ai_comment_channel_slug);
  if (!targets.length) {
    const slug = await resolveDefaultSlug(database);
    if (slug) {
      targets = [{ slug, lang: defaultLangForChannel(slug), langPinned: false }];
    }
  }
  if (!targets.length) {
    logger?.warn?.('没有渠道，跳过 AI 评论任务');
    return { ok: false, generated: 0, reason: '没有可用渠道' };
  }

  const aiUsers = await ensureAiUserPool(database);
  if (!aiUsers.length) {
    logger?.warn?.('没有 AI 用户，跳过 AI 评论任务');
    return { ok: false, generated: 0, reason: '没有 AI 用户（请在「用户」里勾选 AI 用户）' };
  }
  const products = await database('products').whereIn('sku', skus).select('id', 'sku');
  const productMap = new Map(products.map((p) => [p.sku, p.id]));

  const count = Math.max(Number(settings.ai_comment_daily_count) || 10, 1);

  let generated = 0;
  const perChannel = [];
  const recentUserIds = [];

  for (const { slug, lang: pinnedLang, langPinned } of targets) {
    let table;
    try {
      table = await ensureChannelTable(database, slug);
    } catch (e) {
      logger?.warn?.(`渠道 ${slug} 不存在或评论表未初始化，跳过`);
      continue;
    }

    const channelSkus = await resolveSkusForCommentChannel(database, env, slug);
    const validSkus = channelSkus.filter((sku) => productMap.has(sku));
    if (!validSkus.length) {
      logger?.warn?.(`渠道 ${slug} 无可用 SKU（Saleor 与产品表）`);
      continue;
    }

    let channelGenerated = 0;
    for (let i = 0; i < count; i += 1) {
      const sku = pickRandom$1(validSkus);
      const inserted = await insertOneAiComment(
        database,
        table,
        productMap.get(sku),
        sku,
        slug,
        langPinned,
        pinnedLang,
        aiUsers,
        recentUserIds,
      );
      if (!inserted) continue;
      generated += 1;
      channelGenerated += 1;
      logger?.info?.(`AI 评论已生成 [${slug}]: ${sku}`);
    }
    perChannel.push({ slug, lang: langPinned ? pinnedLang : 'random', count: channelGenerated });
  }

  return { ok: true, generated, channels: perChannel };
}

function dedupeTargetsBySlug(targets) {
  const seen = new Map();
  for (const target of targets) {
    if (!seen.has(target.slug)) seen.set(target.slug, target);
  }
  return [...seen.values()];
}

async function removeOrphanChannelComments(database, env, channelSlug, logger) {
  const channelSkus = await resolveSkusForCommentChannel(database, env, channelSlug);
  const allowed = new Set(channelSkus);
  if (!allowed.size) return 0;

  let table;
  try {
    table = await ensureChannelTable(database, channelSlug);
  } catch {
    return 0;
  }

  const products = await database('products').select('id', 'sku');
  const orphanIds = products.filter((p) => !allowed.has(p.sku)).map((p) => p.id);
  if (!orphanIds.length) return 0;

  const placeholders = orphanIds.map(() => '?').join(',');
  const result = await database.raw(
    `DELETE FROM "${table}" WHERE product_id IN (${placeholders}) RETURNING id`,
    orphanIds,
  );
  const removed = result.rows?.length ?? 0;
  if (removed > 0) {
    logger?.info?.(`渠道 ${channelSlug} 已清理非本渠道商品评论 ${removed} 条`);
  }
  return removed;
}

/**
 * 将各 SKU 评论数调整到稳定随机目标（2～25），解决「全部一样」的平分问题。
 */
async function rebalanceAiCommentCounts(database, logger, env = process.env) {
  const settings = await getAppSettings(database);
  const skus = parseJsonArray(settings.ai_comment_skus);
  if (!skus.length) {
    return { ok: false, reason: '未配置 AI Comment Skus' };
  }

  let targets = parseChannelTargets(settings.ai_comment_channel_slug);
  if (!targets.length) {
    const slug = await resolveDefaultSlug(database);
    if (slug) {
      targets = [{ slug, lang: defaultLangForChannel(slug), langPinned: false }];
    }
  }
  if (!targets.length) {
    return { ok: false, reason: '没有可用渠道' };
  }

  const aiUsers = await ensureAiUserPool(database);
  if (!aiUsers.length) {
    return { ok: false, reason: '没有 AI 用户' };
  }

  const products = await database('products').select('id', 'sku');
  const productMap = new Map(products.map((p) => [p.sku, p.id]));

  const recentUserIds = [];
  const details = [];
  let added = 0;
  let removed = 0;
  let orphansRemoved = 0;

  for (const { slug, lang: pinnedLang, langPinned } of dedupeTargetsBySlug(targets)) {
    orphansRemoved += await removeOrphanChannelComments(database, env, slug, logger);

    let table;
    try {
      table = await ensureChannelTable(database, slug);
    } catch {
      continue;
    }

    const channelSkus = await resolveSkusForCommentChannel(database, env, slug);
    const validSkus = channelSkus.filter((sku) => productMap.has(sku));
    if (!validSkus.length) continue;

    for (const sku of validSkus) {
      const productId = productMap.get(sku);
      const target = targetCommentCountForSku(sku);
      const current = await countProductComments(database, table, productId);

      if (current > target) {
        const deleted = await trimProductComments(database, table, productId, current - target);
        removed += deleted;
        details.push({ slug, sku, before: current, after: current - deleted, target });
        continue;
      }

      if (current < target) {
        let after = current;
        for (let i = current; i < target; i += 1) {
          const inserted = await insertOneAiComment(
            database,
            table,
            productId,
            sku,
            slug,
            langPinned,
            pinnedLang,
            aiUsers,
            recentUserIds,
          );
          if (!inserted) break;
          added += 1;
          after += 1;
        }
        details.push({ slug, sku, before: current, after, target });
        continue;
      }

      details.push({ slug, sku, before: current, after: current, target });
    }
  }

  logger?.info?.(`评论数 rebalance 完成：新增 ${added}，删除 ${removed}，清理非本渠道 ${orphansRemoved}`);
  return { ok: true, added, removed, orphansRemoved, products: details.length, details };
}

async function collectProductLangs(database, productId, channels) {
  const langs = new Set(['zh', 'en']);

  for (const { slug } of channels) {
    const table = await ensureChannelTable(database, slug).catch(() => null);
    if (!table) continue;

    const langRows = await database.raw(
      `SELECT DISTINCT lang FROM "${table}" WHERE product_id = ? AND lang IS NOT NULL`,
      [productId],
    );
    for (const row of langRows.rows ?? []) {
      if (!row.lang) continue;
      langs.add(String(row.lang).split('-')[0]);
    }
  }

  return [...langs];
}

async function runSummaryTasks(database, logger) {
  const settings = await getAppSettings(database);
  if (!settings.ai_summary_enabled) return;

  const channels = await database('channels').select('slug');
  const products = await database('products').select('id', 'sku');

  for (const product of products) {
    let totalRating = 0;
    let totalCount = 0;
    const samples = [];

    for (const { slug } of channels) {
      const table = await ensureChannelTable(database, slug).catch(() => null);
      if (!table) continue;

      const statRows = await database.raw(
        `SELECT AVG(rating)::float AS avg_rating, COUNT(*)::int AS count
         FROM "${table}" WHERE product_id = ?`,
        [product.id],
      );
      const stat = statRows.rows?.[0];
      if (!stat?.count) continue;

      totalRating += Number(stat.avg_rating) * Number(stat.count);
      totalCount += Number(stat.count);

      const commentRows = await database.raw(
        `SELECT content FROM "${table}" WHERE product_id = ?
         ORDER BY date_created DESC LIMIT 5`,
        [product.id],
      );
      samples.push(...(commentRows.rows ?? []).map((r) => r.content));
    }

    if (!totalCount) continue;

    const avgScore = Math.round((totalRating / totalCount) * 10) / 10;
    const langs = await collectProductLangs(database, product.id, channels);
    const existing = await database('ai_summaries')
      .where({ product_id: product.id })
      .first();
    const summariesByLang = {};

    if (existing?.summaries) {
      let parsed = existing.summaries;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          parsed = null;
        }
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        Object.assign(summariesByLang, parsed);
      }
    }

    for (const lang of langs) {
      summariesByLang[lang] = await generateSummaries(
        database,
        avgScore,
        samples.slice(0, 10),
        lang,
      );
    }

    if (existing) {
      await database('ai_summaries')
        .where({ id: existing.id })
        .update({
          avg_score: avgScore,
          summaries: JSON.stringify(summariesByLang),
          date_updated: new Date(),
        });
    } else {
      await database('ai_summaries').insert({
        product_id: product.id,
        avg_score: avgScore,
        summaries: JSON.stringify(summariesByLang),
      });
    }
  }

  logger?.info?.('AI 摘要任务完成');
}

async function runSummaryTasksIfDue(database, logger, summaryRunMarks) {
  const settings = await getAppSettings(database);
  if (!settings.ai_summary_enabled) return;

  const times = parseJsonArray(settings.ai_summary_times, ['09:00', '18:00']);
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const mark = `${now.toISOString().slice(0, 10)} ${hh}:${mm}`;

  for (const time of times) {
    if (time === `${hh}:${mm}` && !summaryRunMarks.has(`${mark}:${time}`)) {
      summaryRunMarks.add(`${mark}:${time}`);
      await runSummaryTasks(database, logger);
    }
  }

  if (summaryRunMarks.size > 200) summaryRunMarks.clear();
}

/** Studio 界面裁剪：隐藏用不到的平台入口 */
const STUDIO_TRIM_CSS = `
#app a[href*="/settings/marketplace"],
#app a[href*="/settings/extensions"],
#app a[href*="/settings/flows"],
#app a[href*="/settings/ai"],
#app a[href*="/settings/translations"],
#app a[href*="/settings/bookmarks"],
#app a[href*="/settings/appearance"],
#app a[href*="/settings/insights"],
#app a[href*="/settings/data-model"],
#app a[href*="/settings/roles"],
#app a[href*="/settings/policies"],
#app a[href*="/settings/presets"],
#app a[href*="/admin/users"],
#app a[href*="/users/"],
#app [data-module="users"],
#app a[href*="github.com/directus/directus/issues"],
#app a[href*="roadmap.directus.io"],
#app a[href*="directus.io/docs"],
#app a[href*="github.com/directus/directus/releases"],
/* AI 助手 / 消息 */
#app .ai-sidebar-detail,
#app .ai-assistant,
#app button:has(i[data-icon="smart_toy"]),
#app button:has(i[data-icon="forum"]),
#app button:has(i[data-icon="chat"]),
#app button:has(i[data-icon="chat_bubble"]),
/* 通知铃铛 */
#app button:has(i[data-icon="notifications"]),
#app button:has(i[data-icon="notifications_active"]) {
  display: none !important;
}
/* 评论页隐藏「创建条目」占位按钮 */
#app a[href*="/content/comment_manager/+"] {
  display: none !important;
}
/* 内容模型 / AI日志是自定义 layout 的承载集合，没有业务字段；隐藏「新建」入口 */
#app a[href*="/content/content_models/+"],
#app a[href*="/content/content_ai_logs/+"] {
  display: none !important;
}
/* 设置导航只剩「设置」一项后，隐藏多余的分隔线（仅设置路由下生效） */
body.pl-on-settings .module-nav .v-divider,
body.pl-on-settings .module-nav .nav-divider,
body.pl-on-settings .module-nav hr {
  display: none !important;
}
/* 项目设置页隐藏用不到的分区：模块 / 可视化编辑器 / 用户注册 /
   文件和存储 / 反馈 / 共同编辑 / 映射 / 图像编辑器 */
body.pl-on-settings [data-field="modules_divider"],
body.pl-on-settings [data-field="module_bar"],
body.pl-on-settings [data-field="visual_editor_divider"],
body.pl-on-settings [data-field="visual_editor_urls"],
body.pl-on-settings [data-field="public_registration_divider"],
body.pl-on-settings [data-field="public_registration"],
body.pl-on-settings [data-field="public_registration_verify_email"],
body.pl-on-settings [data-field="public_registration_role"],
body.pl-on-settings [data-field="public_registration_email_filter"],
body.pl-on-settings [data-field="files_divider"],
body.pl-on-settings [data-field="storage_divider"],
body.pl-on-settings [data-field="storage_asset_presets"],
body.pl-on-settings [data-field="storage_asset_transform"],
body.pl-on-settings [data-field="storage_default_folder"],
body.pl-on-settings [data-field="reporting_divider"],
body.pl-on-settings [data-field="report_bug_url"],
body.pl-on-settings [data-field="report_feature_url"],
body.pl-on-settings [data-field="report_error_url"],
body.pl-on-settings [data-field="collaborative_editing_divider"],
body.pl-on-settings [data-field="collaborative_editing_enabled"],
body.pl-on-settings [data-field="map_divider"],
body.pl-on-settings [data-field="mapbox_key"],
body.pl-on-settings [data-field="basemaps"],
body.pl-on-settings [data-field="image_editor"],
body.pl-on-settings [data-field="custom_aspect_ratios"] {
  display: none !important;
}
/* 系统配置：未使用的 OIDC Token URL 隐藏（实际只用 JWKS / Userinfo / Issuer） */
#app [data-field="oidc_token_url"] {
  display: none !important;
}
/* 系统配置：AI / OIDC 单行输入，避免 TEXT 列被渲染成巨大多行框 */
#app [data-field="oidc_jwks_url"] .input,
#app [data-field="oidc_userinfo_url"] .input,
#app [data-field="oidc_issuer"] .input,
#app [data-field="ai_api_url"] .input,
#app [data-field="ai_api_key"] .input,
#app [data-field="ai_model"] .input {
  min-height: 44px !important;
  max-height: 44px !important;
  resize: none !important;
}
#app [data-field="ai_api_key"] textarea,
#app [data-field="ai_model"] textarea,
#app [data-field="ai_api_url"] textarea {
  min-height: 44px !important;
  max-height: 44px !important;
  resize: none !important;
}
/* 固定退出登录按钮（纯链接，贴在左侧模块栏底部，透明背景与模块栏融为一体）
   默认隐藏，由脚本在存在模块栏（已登录）时才显示，避免登录页出现。 */
#pl-logout {
  position: fixed;
  left: 0;
  bottom: 0;
  z-index: 50;
  width: var(--theme--navigation--modules--width, 64px);
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 10px 0 14px;
  cursor: pointer;
  border: none;
  text-decoration: none;
  background: transparent;
  color: var(--theme--foreground-subdued, #a2a5b9);
}
#pl-logout:hover {
  color: var(--theme--danger, #e35169);
}
#pl-logout .pl-logout-ico {
  font-size: 22px;
  line-height: 1;
}
#pl-logout .pl-logout-txt {
  font-size: 11px;
  line-height: 1.1;
}
/* 给模块栏底部留出退出按钮的空间，避免遮挡设置 */
#app .module-bar {
  padding-bottom: 64px !important;
}
/* 评论管理：筛选栏单行，控件高度 40px */
#app .pl-cmt-page > .pl-cmt-toolbar {
  display: flex !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  gap: 8px !important;
  width: 100% !important;
  margin-bottom: 18px !important;
  overflow-x: auto;
  --v-button-height: 40px;
  --v-input-height: 40px;
  --theme--form--field--input--height: 40px;
  --v-button-min-width: auto;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-label {
  flex: 0 0 auto !important;
  margin: 0 !important;
  margin-bottom: 0 !important;
  white-space: nowrap !important;
  font-size: 13px !important;
  line-height: 40px !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap {
  flex: 0 0 auto !important;
  min-width: 0 !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--channel,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--sku,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap--email {
  width: 140px !important;
  max-width: 140px !important;
  flex-basis: 140px !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-input,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl-wrap .v-select {
  width: 100% !important;
  max-width: 100% !important;
}
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-ctrl,
#app .pl-cmt-page > .pl-cmt-toolbar .pl-cmt-btn,
#app .pl-cmt-page > .pl-cmt-toolbar .v-input,
#app .pl-cmt-page > .pl-cmt-toolbar .v-select,
#app .pl-cmt-page > .pl-cmt-toolbar .v-button {
  flex: 0 0 auto !important;
  min-width: 0 !important;
  height: 40px !important;
  min-height: 40px !important;
  max-height: 40px !important;
  --v-button-height: 40px;
  --v-input-height: 40px;
  --v-button-min-width: auto;
}
#app .pl-cmt-page > .pl-cmt-toolbar .v-input .input,
#app .pl-cmt-page > .pl-cmt-toolbar .v-select .input,
#app .pl-cmt-page > .pl-cmt-toolbar .v-button .button {
  height: 40px !important;
  min-height: 40px !important;
  max-height: 40px !important;
  block-size: 40px !important;
  line-height: 40px !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}
/* 产品 SKU、系统配置渠道等：保证多行输入框高度（线上未跑 migrate 时仍可用） */
#app [data-field="sku"] textarea,
#app [data-field="ai_comment_channel_slug"] textarea,
#app [data-field="comment_prompt"] textarea,
#app [data-field="summary_prompt"] textarea {
  min-height: 140px !important;
  resize: vertical;
}
/* 产品列表：Saleor 同步按钮 */
#pl-saleor-sync-btn {
  display: inline-flex !important;
  align-items: center;
  gap: 6px;
  margin-right: 8px;
  padding: 0 12px;
  height: 44px;
  border-radius: 999px;
  border: 1px solid var(--theme--primary);
  color: var(--theme--primary);
  background: var(--theme--background);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  font-family: inherit;
  line-height: 1;
}
#pl-saleor-sync-btn:hover {
  background: var(--theme--primary-background);
}
`;

const STUDIO_TRIM_JS = `
(function () {
  if (window.__plStudioTrim) return;
  window.__plStudioTrim = true;

  function hideNoiseButtons(root) {
    const icons = new Set([
      'notifications',
      'notifications_active',
      'forum',
      'chat',
      'chat_bubble',
      'smart_toy',
    ]);
    root.querySelectorAll('button').forEach((btn) => {
      const icon = btn.querySelector('i[data-icon]');
      const name = icon?.getAttribute('data-icon') || '';
      if (icons.has(name)) btn.style.setProperty('display', 'none', 'important');
    });
  }

  function toggleLogout() {
    const el = document.getElementById('pl-logout');
    if (!el) return;
    // 只有存在模块栏（已登录）时才显示退出按钮，登录页不显示
    const loggedIn = !!document.querySelector('#app .module-bar');
    el.style.setProperty('display', loggedIn ? 'flex' : 'none', 'important');
  }

  function isProductsListPage() {
    var path = location.pathname.replace(/\\/+$/, '');
    return path.indexOf('/content/') !== -1 && /\\/products$/.test(path);
  }

  function plAuthHeaders() {
    var headers = { 'Content-Type': 'application/json' };
    try {
      var raw = localStorage.getItem('directus-auth');
      if (raw) {
        var auth = JSON.parse(raw);
        if (auth && auth.access_token) {
          headers['Authorization'] = 'Bearer ' + auth.access_token;
        }
      }
    } catch (e) {}
    return headers;
  }

  function runSaleorSync(btn) {
    if (!confirm('从 Saleor 同步商品？新 SKU 会追加到「产品」和 AI Comment Skus。')) return;
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '同步中…';
    fetch('/public-api/admin/sync-saleor-products', {
      method: 'POST',
      headers: plAuthHeaders(),
      credentials: 'include',
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (res) {
        if (res.data && res.data.ok) {
          alert(
            '同步完成\\n新增产品: ' +
              res.data.productsCreated +
              '\\nAI Comment Skus 追加: ' +
              (res.data.aiCommentSkusAppended || 0) +
              ' 个',
          );
          location.reload();
        } else {
          alert('同步失败: ' + ((res.data && res.data.reason) || res.data.error || '未知错误'));
        }
      })
      .catch(function (e) {
        alert('同步失败: ' + e.message);
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = oldText;
      });
  }

  function createSaleorSyncBtn(id) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.title = '从 Saleor 同步商品（追加到产品与 AI Comment Skus）';
    btn.textContent = 'Saleor 同步';
    btn.onclick = function () {
      runSaleorSync(btn);
    };
    return btn;
  }

  function findProductsAddControl() {
    var linkSelectors = [
      'a[href*="/content/products/+"], a[href$="/content/products/+"]',
      'a[href*="/products/+"], a[href$="/products/+"]',
    ];
    for (var i = 0; i < linkSelectors.length; i++) {
      var link = document.querySelector(linkSelectors[i]);
      if (link) return link;
    }
    var bars = document.querySelectorAll('.header-bar');
    for (var b = 0; b < bars.length; b++) {
      var icon = bars[b].querySelector('[data-icon="add"], i[data-icon="add"]');
      if (!icon) continue;
      return icon.closest('button, a, [role="button"]') || icon.parentElement;
    }
    return null;
  }

  function findProductsHeaderActions() {
    var selectors = [
      '.header-bar .cell.end .actions',
      '.header-bar .actions',
      '#main-content .header-bar .actions',
      '#main-content header .actions',
      '.private-view .header-bar .actions',
      '#app .header-bar .actions',
    ];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el) return el;
    }
    return null;
  }

  function cleanupSaleorSyncBtn() {
    var btn = document.getElementById('pl-saleor-sync-btn');
    if (btn) btn.remove();
    var wrap = document.getElementById('pl-saleor-sync-wrap');
    if (wrap) wrap.remove();
  }

  function mountSaleorSyncBtn(btn) {
    var addCtrl = findProductsAddControl();
    if (addCtrl && addCtrl.parentElement) {
      addCtrl.parentElement.insertBefore(btn, addCtrl);
      return true;
    }
    var actions = findProductsHeaderActions();
    if (actions) {
      var primary = actions.querySelector('.primary') || actions;
      primary.insertBefore(btn, primary.firstChild);
      return true;
    }
    var cellEnd = document.querySelector('.header-bar .cell.end');
    if (cellEnd) {
      cellEnd.insertBefore(btn, cellEnd.firstChild);
      return true;
    }
    return false;
  }

  function injectProductBulkLink() {
    if (!isProductsListPage()) {
      cleanupSaleorSyncBtn();
      return;
    }
    if (document.getElementById('pl-saleor-sync-btn')) return;
    mountSaleorSyncBtn(createSaleorSyncBtn('pl-saleor-sync-btn'));
  }

  function onDomUpdate() {
    hideNoiseButtons(document);
    toggleLogout();
    injectProductBulkLink();
    // 标记是否在设置路由，配合 CSS 隐藏设置导航里的分隔线
    document.body.classList.toggle(
      'pl-on-settings',
      location.pathname.indexOf('/settings') !== -1,
    );
    if (location.pathname.includes('/comment-manager')) {
      location.replace('/admin/content/comment_manager');
    }
    // 设置模块只保留「设置」页：进入数据模型/角色/策略/书签时跳到项目设置。
    // 优先走 SPA 客户端跳转（点击导航里的「设置」链接），避免整页重载导致的闪烁。
    var p = location.pathname;
    var needSettingsRedirect =
      /\\/settings\\/(data-model|roles|policies|presets)\\b/.test(p) ||
      /\\/settings\\/?$/.test(p);
    if (needSettingsRedirect) {
      if (!window.__plSettingsRedirecting) {
        window.__plSettingsRedirecting = true;
        var link = document.querySelector('a[href$="/settings/project"]');
        if (link) {
          link.click();
        } else {
          location.replace('/admin/settings/project');
        }
      }
    } else {
      window.__plSettingsRedirecting = false;
    }
  }

  const observer = new MutationObserver(onDomUpdate);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  onDomUpdate();
})();
`;

const LOGOUT_HTML = `
<a id="pl-logout" href="/admin/logout" title="退出登录">
  <span class="pl-logout-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span>
  <span class="pl-logout-txt">退出</span>
</a>`;

const MODULE_BAR = [
  { type: 'module', id: 'content', enabled: true },
  { type: 'module', id: 'users', enabled: false },
  { type: 'module', id: 'files', enabled: false },
  { type: 'module', id: 'insights', enabled: false },
  { type: 'module', id: 'settings', enabled: true, locked: true },
];

function trimSettings(settings) {
  if (!settings) return settings;
  settings.module_bar = MODULE_BAR;
  settings.project_name = settings.project_name || '评论系统';
  settings.project_descriptor = settings.project_descriptor || '评论系统管理后台';
  settings.report_bug_url = null;
  settings.report_feature_url = null;
  settings.report_error_url = null;
  settings.custom_css = STUDIO_TRIM_CSS.trim();
  return settings;
}

/** 启动时补全 Studio 字段与模块栏（免手动跑 migrate） */
async function bootstrapStudioFields(database, logger) {
  await database.raw(`
    ALTER TABLE app_settings
      ADD COLUMN IF NOT EXISTS saleor_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS saleor_skus_by_channel JSONB NOT NULL DEFAULT '{}'::jsonb
  `);

  // OIDC / API URL 等字段统一为 TEXT，避免 VALUE_TOO_LONG（Directus 从库表自省类型，无需改 directus_fields）
  await database.raw(`
    ALTER TABLE app_settings
      ALTER COLUMN oidc_token_url TYPE TEXT,
      ALTER COLUMN oidc_jwks_url TYPE TEXT,
      ALTER COLUMN oidc_userinfo_url TYPE TEXT,
      ALTER COLUMN oidc_issuer TYPE TEXT,
      ALTER COLUMN ai_api_url TYPE TEXT,
      ALTER COLUMN ai_api_key TYPE TEXT,
      ALTER COLUMN ai_model TYPE TEXT,
      ALTER COLUMN comment_prompt TYPE TEXT,
      ALTER COLUMN summary_prompt TYPE TEXT,
      ALTER COLUMN ai_comment_channel_slug TYPE TEXT
  `);

  await database.raw(`
    UPDATE directus_fields
    SET required = false,
        validation = NULL,
        hidden = false
    WHERE collection = 'app_settings'
      AND field IN (
        'oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer',
        'ai_api_url', 'ai_api_key', 'ai_model',
        'saleor_sync_enabled'
      )
  `);

  await database.raw(`
    UPDATE directus_fields
    SET hidden = true,
        required = false
    WHERE collection = 'app_settings'
      AND field IN (
        'comment_prompt', 'summary_prompt', 'ai_comment_channel_slug',
        'ai_comment_enabled', 'ai_comment_daily_count', 'ai_comment_skus',
        'ai_summary_enabled', 'ai_summary_times', 'saleor_skus_by_channel'
      )
  `);

  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width)
    SELECT 'app_settings', 'saleor_skus_by_channel', 'input-code', true, true, 15, 'full'
    WHERE NOT EXISTS (
      SELECT 1 FROM directus_fields
      WHERE collection = 'app_settings' AND field = 'saleor_skus_by_channel'
    )
  `);
  await database.raw(`
    UPDATE directus_fields
    SET hidden = true, readonly = true
    WHERE collection = 'app_settings' AND field = 'saleor_skus_by_channel'
  `);

  await database.raw(`
    UPDATE directus_fields
    SET interface = 'input', width = 'full', hidden = false, required = false
    WHERE collection = 'app_settings'
      AND field IN ('oidc_jwks_url', 'oidc_userinfo_url', 'oidc_issuer', 'ai_api_url')
  `);

  await database.raw(`
    UPDATE directus_fields
    SET interface = 'input', width = 'half', hidden = false, required = false
    WHERE collection = 'app_settings'
      AND field IN ('ai_api_key', 'ai_model')
  `);

  await database.raw(`
    UPDATE directus_fields
    SET hidden = true,
        required = false
    WHERE collection = 'app_settings' AND field = 'oidc_token_url'
  `);

  await database.raw(`
    INSERT INTO directus_fields (collection, field, interface, hidden, readonly, sort, width, translations, note)
    SELECT
      'app_settings',
      'saleor_sync_enabled',
      'boolean',
      false,
      false,
      14,
      'half',
      '[{"language":"zh-CN","translation":"自动同步 Saleor 商品","singular":"自动同步 Saleor 商品","plural":"自动同步 Saleor 商品"}]'::json,
      '开启后从 lynkvape.com 拉取商品 slug，写入「产品」并更新 AI Comment Skus（启动时、每天 00:05、保存本页时执行）'
    WHERE NOT EXISTS (
      SELECT 1 FROM directus_fields
      WHERE collection = 'app_settings' AND field = 'saleor_sync_enabled'
    )
  `);

  await database.raw(`
    UPDATE directus_fields
    SET interface = 'boolean',
        hidden = false,
        readonly = false,
        sort = 14,
        width = 'half',
        translations = '[{"language":"zh-CN","translation":"自动同步 Saleor 商品","singular":"自动同步 Saleor 商品","plural":"自动同步 Saleor 商品"}]'::json,
        note = '开启后从 lynkvape.com 拉取商品 slug，追加到「产品」与 AI Comment Skus（启动时、每天 00:05、保存本页时执行）'
    WHERE collection = 'app_settings' AND field = 'saleor_sync_enabled'
  `);

  const moduleBarJson = JSON.stringify(MODULE_BAR);
  await database.raw(
    `UPDATE directus_settings SET module_bar = ?::json WHERE id = (SELECT id FROM directus_settings LIMIT 1)`,
    [moduleBarJson],
  );

  logger?.info?.('Studio 字段 saleor_sync_enabled 与模块栏已就绪');
}

/**
 * 内容引擎：站点 / 类型 / 字段 / 值
 *
 * 这里是纯函数，不碰数据库，方便单独测试。
 * 数据库相关放在 content-store.js / content-review.js。
 */

const DEFAULT_SITE_KEY = '24kvape';
const DEFAULT_SITE_NAME = '24K Vape';

function asObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function asJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function cleanString(value, max = 255) {
  return String(value ?? '').trim().slice(0, max);
}

function normalizeSiteKey(value) {
  return cleanString(value, 64).toLowerCase() || DEFAULT_SITE_KEY;
}

function defaultSiteKey(env = process.env) {
  return normalizeSiteKey(env.DEFAULT_SITE_KEY || env.SITE_KEY || DEFAULT_SITE_KEY);
}

function defaultSiteName(env = process.env) {
  return cleanString(env.DEFAULT_SITE_NAME || DEFAULT_SITE_NAME, 255);
}

function splitCsv(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 字段能力：返回给前台/后台的布尔值 */
function fieldFlags(field) {
  return {
    submit: Boolean(field.submit_enabled),
    read: Boolean(field.read_enabled),
    loginRequired: Boolean(field.login_required),
    readLoginRequired: Boolean(field.read_login_required),
    aiEnabled: Boolean(field.ai_enabled),
    required: Boolean(field.required),
  };
}

/** 公开字段定义：不泄漏 validation 里的内部规则（可按需补） */
function publicField(field) {
  const options = asObject(field.options);
  return {
    key: field.key,
    label: field.label,
    type: field.field_type,
    required: Boolean(field.required),
    ...fieldFlags(field),
    ...(Object.keys(options).length ? { options } : {}),
  };
}

/**
 * 读侧可见字段。
 * canReadPrivate=true（已登录用户）才包含 read_login_required。
 * API Key 不算私人读。
 */
function viewableFields(fields, { canReadPrivate = false } = {}) {
  return fields.filter((field) => {
    if (field.enabled === false || !field.read_enabled) return false;
    if (field.read_login_required && !canReadPrivate) return false;
    return true;
  });
}

function readableFields(fields, options = {}) {
  return viewableFields(fields, options).map(publicField);
}

function submitFields(fields) {
  return fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
}

function fieldsRequireLogin(fields) {
  return submitFields(fields).some((field) => field.login_required);
}

/** 类型 settings：已购买才能提交（兼容旧 verifiedPurchaseOnly） */
function typeRequiresVerifiedPurchase(settings) {
  const cfg = asObject(settings);
  return cfg.verifiedPurchaseRequired === true || cfg.verifiedPurchaseOnly === true;
}

/** 评论读路径：entries（JSON）或 comments（旧表） */
function reviewReadsFromEntries(type, env = process.env) {
  if (String(env.CONTENT_REVIEW_READ_FROM_ENTRIES || '').trim() === '1') return true;
  if (String(env.CONTENT_REVIEW_READ_FROM_ENTRIES || '').trim() === '0') return false;
  const source = asObject(type?.settings).source;
  return source === 'entries' || source == null || source === '';
}

/** 非评论类型，或评论已切到 entries */
function usesEntriesStore(type, env = process.env) {
  return !isReviewType(type) || reviewReadsFromEntries(type, env);
}

/** 评论是否仍双写旧 comments_{slug} 表（默认关；主数据在内容列表） */
function reviewWritesComments(type, env = process.env) {
  if (String(env.CONTENT_REVIEW_DUAL_WRITE || '').trim() === '0') return false;
  if (String(env.CONTENT_REVIEW_DUAL_WRITE || '').trim() === '1') return true;
  const settings = asObject(type?.settings);
  if (settings.writeComments === true) return true;
  if (settings.writeComments === false) return false;
  // 仅当显式读旧表时才双写；entries 主路径默认不写旧表
  return settings.source === 'comments';
}

/** 对外类型 Key 别名（YAML pinglun → 现网 product_review） */
const TYPE_KEY_ALIASES = Object.freeze({
  pinglun: 'product_review',
  comment: 'product_review',
  review: 'product_review',
});

function normalizeTypeKey(value) {
  const key = cleanString(value, 64).toLowerCase();
  if (!key) return '';
  return TYPE_KEY_ALIASES[key] || key;
}

function isReviewType(typeOrKey) {
  if (typeof typeOrKey === 'string') {
    const key = normalizeTypeKey(typeOrKey);
    return key === 'product_review';
  }
  const key = typeOrKey?.key;
  return key === 'product_review' || asObject(typeOrKey?.settings).source === 'comments';
}

function entryStatusFromSettings(settings, type = null) {
  if (type && typeof type.moderation === 'boolean') {
    return type.moderation ? 'pending' : 'published';
  }
  return asObject(settings).moderation === true ? 'pending' : 'published';
}

function stripHtml(value) {
  return String(value ?? '')
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** 只允许非常有限的安全标签；公开提交默认走纯文本。 */
function sanitizeRichText(value, options = {}) {
  if (!options.allowHtml) return stripHtml(value);
  return String(value ?? '')
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript\s*:/gi, '')
    .trim();
}

function isMediaRef(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text) return false;
  return /^https?:\/\//i.test(text) || text.startsWith('/assets/') || text.startsWith('assets/');
}

function choiceValues(options) {
  const choices = options?.choices;
  if (!Array.isArray(choices)) return null;
  return choices
    .map((choice) =>
      typeof choice === 'string'
        ? choice
        : choice && typeof choice === 'object'
          ? choice.value
          : null,
    )
    .filter((value) => value != null);
}

function numberInRange(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  if (min != null && num < Number(min)) return null;
  if (max != null && num > Number(max)) return null;
  return num;
}

/**
 * 校验单个字段值，返回 { ok, value, error }。
 * 空值交给 validateSubmission 判断 required。
 */
function coerceFieldValue(field, raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: undefined };
  }
  const options = asObject(field.options);

  switch (field.field_type) {
    case 'text':
    case 'textarea':
    case 'account':
    case 'user': {
      if (typeof raw !== 'string' && typeof raw !== 'number') {
        return { ok: false, error: `${field.label || field.key} 需要文本` };
      }
      const max = Number(options.maxLength) || (field.field_type === 'account' ? 255 : 10000);
      // options.raw=true：源文，不 strip；公开渲染时由前台决定是否转义
      const value = String(raw).trim().slice(0, max);
      return { ok: true, value };
    }
    case 'rich_text': {
      if (typeof raw !== 'string') {
        return { ok: false, error: `${field.label || field.key} 需要文本` };
      }
      const max = Number(options.maxLength) || 20000;
      return { ok: true, value: sanitizeRichText(raw, options).slice(0, max) };
    }
    case 'number': {
      const value = numberInRange(raw, options.min, options.max);
      return value == null
        ? { ok: false, error: `${field.label || field.key} 需要数字` }
        : { ok: true, value };
    }
    case 'rating': {
      const min = options.min == null ? 1 : Number(options.min);
      const max = options.max == null ? 10 : Number(options.max);
      const value = numberInRange(raw, min, max);
      return value == null
        ? { ok: false, error: `${field.label || field.key} 需要在 ${min}–${max} 之间` }
        : { ok: true, value };
    }
    case 'date':
    case 'datetime': {
      const text = String(raw).trim();
      const time = Date.parse(text);
      if (Number.isNaN(time)) {
        return { ok: false, error: `${field.label || field.key} 日期格式不正确` };
      }
      return { ok: true, value: new Date(time).toISOString() };
    }
    case 'boolean': {
      if (typeof raw === 'boolean') return { ok: true, value: raw };
      if (raw === 1 || raw === '1' || raw === 'true') return { ok: true, value: true };
      if (raw === 0 || raw === '0' || raw === 'false') return { ok: true, value: false };
      return { ok: false, error: `${field.label || field.key} 需要布尔值` };
    }
    case 'select': {
      const values = choiceValues(options);
      const value = String(raw);
      if (values?.length && !values.includes(value)) {
        return { ok: false, error: `${field.label || field.key} 选项无效` };
      }
      return { ok: true, value };
    }
    case 'multi_select': {
      const values = choiceValues(options);
      const list = Array.isArray(raw) ? raw : String(raw).split(',');
      const cleaned = [...new Set(list.map((item) => String(item).trim()).filter(Boolean))];
      if (values?.length && cleaned.some((item) => !values.includes(item))) {
        return { ok: false, error: `${field.label || field.key} 选项无效` };
      }
      return { ok: true, value: cleaned };
    }
    case 'media': {
      const value = String(raw).trim();
      return isMediaRef(value)
        ? { ok: true, value }
        : { ok: false, error: `${field.label || field.key} 需要媒体地址` };
    }
    case 'media_list': {
      const list = Array.isArray(raw) ? raw : [raw];
      const max = Number(options.maxItems) || 6;
      const cleaned = list.map((item) => String(item).trim()).filter(Boolean);
      if (cleaned.length > max) {
        return { ok: false, error: `${field.label || field.key} 最多 ${max} 个文件` };
      }
      if (cleaned.some((item) => !isMediaRef(item))) {
        return { ok: false, error: `${field.label || field.key} 包含无效媒体地址` };
      }
      return { ok: true, value: cleaned };
    }
    case 'tags': {
      const list = Array.isArray(raw) ? raw : String(raw).split(',');
      const cleaned = [...new Set(list.map((item) => String(item).trim()).filter(Boolean))];
      return { ok: true, value: cleaned.slice(0, Number(options.maxItems) || 20) };
    }
    case 'category': {
      const value = cleanString(raw, 128);
      return value
        ? { ok: true, value }
        : { ok: false, error: `${field.label || field.key} 分类不合法` };
    }
    case 'json': {
      if (typeof raw === 'string') {
        try {
          return { ok: true, value: JSON.parse(raw) };
        } catch {
          return { ok: false, error: `${field.label || field.key} 需要合法 JSON` };
        }
      }
      if (raw && typeof raw === 'object') return { ok: true, value: raw };
      return { ok: false, error: `${field.label || field.key} 需要合法 JSON` };
    }
    default:
      return { ok: true, value: raw };
  }
}

/**
 * 校验提交数据：
 * - 只接受 submit_enabled 的字段
 * - 未知字段拒绝，防 mass assignment
 * - required / 类型 / 范围
 */
function validateSubmission(fields, data) {
  const incoming = asObject(data);
  const allowed = new Map();
  for (const field of submitFields(fields)) allowed.set(field.key, field);

  const errors = [];
  const clean = {};

  for (const key of Object.keys(incoming)) {
    if (!allowed.has(key)) errors.push(`未知字段: ${key}`);
  }

  for (const field of allowed.values()) {
    const result = coerceFieldValue(field, incoming[field.key]);
    if (!result.ok) {
      errors.push(result.error);
      continue;
    }
    const empty =
      result.value === undefined ||
      result.value === '' ||
      (Array.isArray(result.value) && result.value.length === 0);
    if (empty) {
      if (field.required) errors.push(`${field.label || field.key} 必填`);
      continue;
    }
    clean[field.key] = result.value;
  }

  return { ok: errors.length === 0, errors, data: clean };
}


/** 只返回当前 viewer 可见字段的数据（公开 API 用） */
function readableData(fields, data, options = {}) {
  const source = asObject(data);
  const out = {};
  for (const field of viewableFields(fields, options)) {
    if (Object.prototype.hasOwnProperty.call(source, field.key)) {
      out[field.key] = source[field.key];
    }
  }
  return out;
}

function mapTypeRow(row) {
  if (!row) return null;
  const settings = asObject(row.settings);
  const moderation =
    row.moderation != null ? Boolean(row.moderation) : settings.moderation === true;
  return {
    id: row.id,
    siteKey: row.site_key,
    key: row.key,
    name: row.name,
    scope: row.scope,
    renderer: row.renderer,
    settings,
    domains: asJsonArray(row.domains),
    moderation,
    enabled: Boolean(row.enabled),
    dateCreated: row.date_created ?? null,
    dateUpdated: row.date_updated ?? null,
  };
}

function mapFieldRow(row) {
  return {
    id: row.id,
    typeId: row.type_id,
    key: row.key,
    label: row.label,
    field_type: row.field_type,
    required: Boolean(row.required),
    position: Number(row.position) || 0,
    submit_enabled: Boolean(row.submit_enabled),
    read_enabled: Boolean(row.read_enabled),
    login_required: Boolean(row.login_required),
    read_login_required: Boolean(row.read_login_required),
    ai_enabled: Boolean(row.ai_enabled),
    is_system: Boolean(row.is_system),
    enabled: row.enabled !== false,
    options: asObject(row.options),
    validation: asObject(row.validation),
  };
}

function mapSlotRow(row) {
  return {
    type: row.type_key || row.key,
    key: row.type_key || row.key,
    label: row.label || row.name,
    renderer: row.renderer,
    position: Number(row.position) || 0,
    displayMode: row.display_mode,
    settings: asObject(row.type_settings || row.settings),
  };
}

/**
 * 内容引擎建表 + 默认数据。
 *
 * 设计成幂等：每次 Directus 启动都执行一遍，已有表和已有配置都不会被覆盖。
 * 这样不用手动跑迁移；database/migrate-content-engine.sql 只是给 DBA/手工部署用。
 */

async function ensureContentSchema(database) {
  try {
    await database.raw(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
  } catch {
    // 托管数据库可能没有扩展权限；PG13+ 自带 gen_random_uuid()
  }

  await database.raw(`
    CREATE TABLE IF NOT EXISTS sites (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      key VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      domain TEXT,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS site_channels (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      channel_slug VARCHAR(128) NOT NULL REFERENCES channels(slug) ON DELETE CASCADE,
      UNIQUE (site_key, channel_slug)
    )
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_types (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      key VARCHAR(64) NOT NULL,
      name VARCHAR(255) NOT NULL,
      scope VARCHAR(16) NOT NULL DEFAULT 'product',
      renderer VARCHAR(32) NOT NULL DEFAULT 'rich_text',
      settings JSONB NOT NULL DEFAULT '{}'::jsonb,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_types_site_key_idx
      ON content_types (site_key, key)
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_types_shared_key_idx
      ON content_types (key) WHERE site_key IS NULL
  `);
  await database.raw(`
    ALTER TABLE content_types
      ADD COLUMN IF NOT EXISTS domains JSONB NOT NULL DEFAULT '[]'::jsonb
  `);
  await database.raw(`
    ALTER TABLE content_types
      ADD COLUMN IF NOT EXISTS moderation BOOLEAN NOT NULL DEFAULT FALSE
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_fields (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      key VARCHAR(64) NOT NULL,
      label VARCHAR(255) NOT NULL,
      field_type VARCHAR(32) NOT NULL,
      required BOOLEAN NOT NULL DEFAULT FALSE,
      position INTEGER NOT NULL DEFAULT 0,
      submit_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      read_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      login_required BOOLEAN NOT NULL DEFAULT FALSE,
      ai_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      options JSONB NOT NULL DEFAULT '{}'::jsonb,
      validation JSONB NOT NULL DEFAULT '{}'::jsonb,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (type_id, key)
    )
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      channel_slug VARCHAR(128),
      product_sku VARCHAR(255),
      locale VARCHAR(8),
      author_id UUID REFERENCES comment_users(id) ON DELETE SET NULL,
      author_name VARCHAR(255),
      author_avatar TEXT,
      status VARCHAR(16) NOT NULL DEFAULT 'published',
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      schema_version INTEGER NOT NULL DEFAULT 1,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await database.raw(`
    ALTER TABLE content_entries
      ADD COLUMN IF NOT EXISTS author_kind VARCHAR(16) NOT NULL DEFAULT 'admin',
      ADD COLUMN IF NOT EXISTS author_admin_id UUID,
      ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS source_ref VARCHAR(512)
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_entries_source_ref_idx
      ON content_entries (type_id, source_ref)
      WHERE source_ref IS NOT NULL
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_categories (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      parent_id UUID REFERENCES content_categories(id) ON DELETE SET NULL,
      slug VARCHAR(128) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_categories_site_slug_idx
      ON content_categories (site_key, slug)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_tags (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      slug VARCHAR(128) NOT NULL,
      name VARCHAR(255) NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_tags_site_slug_idx
      ON content_tags (site_key, slug)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_api_keys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL,
      key_prefix VARCHAR(16) NOT NULL,
      key_hash CHAR(64) NOT NULL UNIQUE,
      scopes JSONB NOT NULL DEFAULT '["content:write"]'::jsonb,
      type_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      last_used_at TIMESTAMPTZ,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by UUID
    )
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_api_keys_site_idx
      ON content_api_keys (site_key, enabled, date_created DESC)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_slots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) NOT NULL REFERENCES sites(key) ON DELETE CASCADE,
      scope VARCHAR(16) NOT NULL DEFAULT 'product',
      target_id VARCHAR(255),
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      label VARCHAR(255),
      position INTEGER NOT NULL DEFAULT 0,
      display_mode VARCHAR(16) NOT NULL DEFAULT 'tab',
      enabled BOOLEAN NOT NULL DEFAULT TRUE
    )
  `);
  await database.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS content_slots_unique_idx
      ON content_slots (site_key, scope, COALESCE(target_id, ''), type_id)
  `);

  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_type_site_date_idx
      ON content_entries (type_id, site_key, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_type_site_product_idx
      ON content_entries (type_id, site_key, product_sku, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_type_channel_idx
      ON content_entries (type_id, channel_slug, status, date_created DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_data_gin
      ON content_entries USING GIN (data jsonb_path_ops)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_slots_site_scope_idx
      ON content_slots (site_key, scope, enabled, position)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_publish_idx
      ON content_entries (status, publish_at)
      WHERE status = 'scheduled'
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_entries_published_idx
      ON content_entries (site_key, type_id, published_at DESC)
  `);

  // Saleor 商品展示信息；Phase 1 先留列，后续 saleor-sync 填
  await database.raw(
    `ALTER TABLE content_fields ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE`,
  );
  // Phase 6：登录才能读取
  await database.raw(
    `ALTER TABLE content_fields ADD COLUMN IF NOT EXISTS read_login_required BOOLEAN NOT NULL DEFAULT FALSE`,
  );

  await database.raw(`ALTER TABLE products ADD COLUMN IF NOT EXISTS name VARCHAR(255)`);
  await database.raw(`ALTER TABLE products ADD COLUMN IF NOT EXISTS thumbnail TEXT`);
  await database.raw(`ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT`);
  await database.raw(
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS specs JSONB NOT NULL DEFAULT '{}'::jsonb`,
  );

  // Phase 5：媒体文件夹 + 文本库 + AI 工作流
  await database.raw(
    `ALTER TABLE media_files ADD COLUMN IF NOT EXISTS folder VARCHAR(255) NOT NULL DEFAULT '/'`,
  );
  await database.raw(
    `ALTER TABLE media_files ADD COLUMN IF NOT EXISTS site_key VARCHAR(64)`,
  );
  await database.raw(`
    CREATE INDEX IF NOT EXISTS media_files_folder_idx
      ON media_files (site_key, folder, date_created DESC)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_text_assets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE CASCADE,
      folder VARCHAR(255) NOT NULL DEFAULT '/',
      title VARCHAR(255),
      body TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_text_assets_folder_idx
      ON content_text_assets (site_key, folder, enabled, date_updated DESC)
  `);

  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_ai_jobs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      site_key VARCHAR(64) REFERENCES sites(key) ON DELETE SET NULL,
      name VARCHAR(255) NOT NULL,
      type_id UUID NOT NULL REFERENCES content_types(id) ON DELETE CASCADE,
      enabled BOOLEAN NOT NULL DEFAULT FALSE,
      field_config JSONB NOT NULL DEFAULT '{}'::jsonb,
      product_source JSONB NOT NULL DEFAULT '{}'::jsonb,
      data_api_url TEXT,
      data_api_password TEXT,
      sample_count INTEGER NOT NULL DEFAULT 5,
      schedule_cron VARCHAR(64),
      daily_limit INTEGER NOT NULL DEFAULT 50,
      last_run_at TIMESTAMPTZ,
      last_error TEXT,
      date_created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      date_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await database.raw(`
    ALTER TABLE content_ai_jobs
      ADD COLUMN IF NOT EXISTS daily_limit INTEGER NOT NULL DEFAULT 50
  `);
  // 任务不绑站/渠：site_key 可空；数据来自任务上的数据接口
  await database.raw(`
    ALTER TABLE content_ai_jobs
      ADD COLUMN IF NOT EXISTS data_api_url TEXT,
      ADD COLUMN IF NOT EXISTS data_api_password TEXT,
      ADD COLUMN IF NOT EXISTS sample_count INTEGER NOT NULL DEFAULT 5
  `);
  await database.raw(`
    DO $$ BEGIN
      ALTER TABLE content_ai_jobs ALTER COLUMN site_key DROP NOT NULL;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `);
  await database.raw(`
    DO $$ BEGIN
      ALTER TABLE content_ai_jobs DROP CONSTRAINT IF EXISTS content_ai_jobs_site_key_fkey;
      ALTER TABLE content_ai_jobs
        ADD CONSTRAINT content_ai_jobs_site_key_fkey
        FOREIGN KEY (site_key) REFERENCES sites(key) ON DELETE SET NULL;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `);
  await database.raw(`
    CREATE TABLE IF NOT EXISTS content_ai_runs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      job_id UUID NOT NULL REFERENCES content_ai_jobs(id) ON DELETE CASCADE,
      status VARCHAR(16) NOT NULL DEFAULT 'running',
      created INTEGER NOT NULL DEFAULT 0,
      failed INTEGER NOT NULL DEFAULT 0,
      skipped INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      finished_at TIMESTAMPTZ
    )
  `);
  await database.raw(`
    ALTER TABLE content_ai_runs
      ADD COLUMN IF NOT EXISTS skipped INTEGER NOT NULL DEFAULT 0
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_ai_jobs_site_idx
      ON content_ai_jobs (site_key, enabled, date_updated DESC)
  `);
  await database.raw(`
    CREATE INDEX IF NOT EXISTS content_ai_runs_job_started_idx
      ON content_ai_runs (job_id, started_at DESC)
  `);
}

/** 评论字段：对齐 YAML（账号/头像/昵称/正文/媒体）+ 评分 */
const REVIEW_FIELDS = [
  {
    key: 'account',
    label: '账号',
    field_type: 'account',
    required: false,
    position: 1,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'avatar',
    label: '头像',
    field_type: 'media',
    required: false,
    position: 2,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'user_name',
    label: '昵称',
    field_type: 'text',
    required: false,
    position: 3,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'created_at',
    label: '时间',
    field_type: 'datetime',
    required: false,
    position: 4,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: true,
    options: {},
  },
  {
    key: 'rating',
    label: '评分',
    field_type: 'rating',
    required: true,
    position: 5,
    submit_enabled: true,
    read_enabled: true,
    login_required: true,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: { min: 1, max: 10 },
  },
  {
    key: 'content',
    label: '正文内容',
    field_type: 'rich_text',
    required: true,
    position: 6,
    submit_enabled: true,
    read_enabled: true,
    login_required: true,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: { maxLength: 5000, allowHtml: false },
  },
  {
    key: 'media',
    label: '媒体文件',
    field_type: 'media_list',
    required: false,
    position: 7,
    submit_enabled: true,
    read_enabled: true,
    login_required: true,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: { maxItems: 6 },
  },
];

const SUMMARY_FIELDS = [
  {
    key: 'product_slug',
    label: '产品 slug',
    field_type: 'text',
    required: true,
    position: 1,
    submit_enabled: true,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: false,
    is_system: false,
    options: {},
  },
  {
    key: 'summaries',
    label: '产品评论摘要',
    field_type: 'json',
    required: false,
    position: 2,
    submit_enabled: false,
    read_enabled: true,
    login_required: false,
    read_login_required: false,
    ai_enabled: true,
    is_system: false,
    options: {
      prompt:
        '给这个产品{{des}}写一个评论的摘要，要求不超过10个字，生成3-5条。评论的列表是{{pl-list}}',
    },
  },
];

const MERCHANT_FIELDS = [
  { key: 'legal_name', label: '法定主体名称', field_type: 'text', required: true, position: 1 },
  { key: 'legal_address', label: '注册地址', field_type: 'textarea', required: false, position: 2 },
  { key: 'vat_id', label: 'VAT / 税号', field_type: 'text', required: false, position: 3 },
  { key: 'register_no', label: '注册号', field_type: 'text', required: false, position: 4 },
  { key: 'email', label: '客服邮箱', field_type: 'text', required: false, position: 5 },
  { key: 'phone', label: '客服电话', field_type: 'text', required: false, position: 6 },
  { key: 'support_hours', label: '客服时间', field_type: 'text', required: false, position: 7 },
  { key: 'guarantee', label: '买家保障说明', field_type: 'textarea', required: false, position: 8 },
  { key: 'member_since', label: '始于', field_type: 'date', required: false, position: 9 },
  { key: 'terms_url', label: 'Terms URL', field_type: 'text', required: false, position: 10 },
  { key: 'privacy_url', label: 'Privacy URL', field_type: 'text', required: false, position: 11 },
  { key: 'returns_url', label: 'Returns URL', field_type: 'text', required: false, position: 12 },
  { key: 'shipping_url', label: 'Shipping URL', field_type: 'text', required: false, position: 13 },
  { key: 'buyer_protection_url', label: 'Buyer protection URL', field_type: 'text', required: false, position: 14 },
];

const SALEOR_CHANNEL_NAMES = {
  'eu-market': 'Europe',
  'jp-market': 'Japan',
  'pl-market': 'Poland',
  'hub-market': '24K Store',
};

async function ensureSaleorChannels(database, env) {
  const slugs = splitCsv(env.SALEOR_CHANNELS || 'eu-market,jp-market,hub-market');
  if (!slugs.length) return;
  const website = String(env.STORE_WEBSITE || env.SITE_URL || 'https://lynkvape.com').trim();
  for (const slug of slugs) {
    await database('channels')
      .insert({
        name: SALEOR_CHANNEL_NAMES[slug] || slug,
        slug,
        website,
      })
      .onConflict('slug')
      .ignore();
  }
}

async function ensureDefaultSite(database, env) {
  const key = defaultSiteKey(env);
  const name = defaultSiteName(env);
  const domain = cleanString(env.SITE_DOMAIN || env.PUBLIC_SITE_URL || '', 255);

  await database('sites')
    .insert({ key, name, domain: domain || null, enabled: true })
    .onConflict('key')
    .ignore();
  if (domain) {
    await database('sites')
      .where({ key })
      .whereNull('domain')
      .update({ domain });
  }

  // 不再自动写入 site_channels：类型/内容不绑站渠；渠道表独立维护即可

  return key;
}

async function ensureFields(database, typeId, fields, defaults = {}) {
  for (const field of fields) {
    const existing = await database('content_fields')
      .where({ type_id: typeId, key: field.key })
      .first();
    if (existing) continue;
    await database('content_fields').insert({
      type_id: typeId,
      submit_enabled: false,
      read_enabled: true,
      login_required: false,
      read_login_required: false,
      ai_enabled: false,
      is_system: false,
      enabled: true,
      ...defaults,
      ...field,
      options: JSON.stringify(field.options || {}),
      validation: JSON.stringify({}),
    });
  }
}

/**
 * 把同 key 的多站点类型合并成全局一份（site_key NULL）。
 * 保留字段最多的那份；把 entries/slots/ai_jobs 的 type_id 指过去。
 */
async function mergeGlobalContentTypes(database, logger) {
  const keys = await database('content_types').distinct('key').pluck('key');
  let merged = 0;
  for (const key of keys) {
    const rows = await database('content_types').where({ key }).orderBy('date_created', 'asc');
    if (!rows.length) continue;

    let keeper = rows.find((row) => row.site_key == null) || null;
    if (!keeper) {
      let bestCount = -1;
      for (const row of rows) {
        const countRow = await database('content_fields')
          .where({ type_id: row.id })
          .count({ count: '*' })
          .first();
        const count = Number(countRow?.count ?? 0);
        if (count > bestCount) {
          bestCount = count;
          keeper = row;
        }
      }
    }
    if (!keeper) continue;

    for (const row of rows) {
      if (row.id === keeper.id) continue;
      const fields = await database('content_fields').where({ type_id: row.id });
      for (const field of fields) {
        const exists = await database('content_fields')
          .where({ type_id: keeper.id, key: field.key })
          .first();
        if (exists) continue;
        const { id: _id, type_id: _typeId, ...rest } = field;
        await database('content_fields').insert({ ...rest, type_id: keeper.id });
      }
      await database('content_entries').where({ type_id: row.id }).update({ type_id: keeper.id });
      await database('content_slots').where({ type_id: row.id }).update({ type_id: keeper.id });
      await database('content_ai_jobs').where({ type_id: row.id }).update({ type_id: keeper.id });
      await database('content_types').where({ id: row.id }).del();
      merged += 1;
    }

    if (keeper.site_key != null) {
      await database('content_types').where({ id: keeper.id }).update({
        site_key: null,
        date_updated: database.fn.now(),
      });
    }
  }
  if (merged) logger?.info?.(`内容类型已合并为全局：处理 ${merged} 个重复类型`);
  return { merged };
}

async function ensureGlobalType(database, { key, name, scope, renderer, settings = {}, fields, fieldDefaults }) {
  let type = await database('content_types').where({ key }).whereNull('site_key').first();
  if (!type) type = await database('content_types').where({ key }).first();

  if (!type) {
    const inserted = await database('content_types')
      .insert({
        site_key: null,
        key,
        name,
        scope,
        renderer,
        settings: JSON.stringify(settings),
        domains: JSON.stringify([]),
        moderation: settings.moderation === true,
        enabled: true,
      })
      .returning('*');
    type = inserted[0];
  } else if (type.site_key != null) {
    await database('content_types').where({ id: type.id }).update({
      site_key: null,
      date_updated: database.fn.now(),
    });
    type = { ...type, site_key: null };
  }

  await ensureFields(database, type.id, fields, fieldDefaults);
  return type;
}

async function ensureProductSlot(database, { siteKey, typeId, label = '评论', position = 1 }) {
  const slot = await database('content_slots')
    .where({ site_key: siteKey, scope: 'product', type_id: typeId })
    .whereNull('target_id')
    .first();
  if (slot) return slot;
  const inserted = await database('content_slots')
    .insert({
      site_key: siteKey,
      scope: 'product',
      target_id: null,
      type_id: typeId,
      label,
      position,
      display_mode: 'tab',
      enabled: true,
    })
    .returning('*');
  return inserted[0];
}

async function ensureReviewType(database, siteKey) {
  const type = await ensureGlobalType(database, {
    key: 'product_review',
    name: '产品评论',
    scope: 'product',
    renderer: 'review_list',
    settings: {
      source: 'entries',
      writeComments: false,
      ratingField: 'rating',
      ratingScale: 10,
      moderation: true,
      submitPolicy: 'logged_in',
      onePerUser: false,
      verifiedPurchaseRequired: false,
      verifiedPurchaseOnly: false,
    },
    fields: REVIEW_FIELDS,
  });
  // 已有环境：关掉默认双写（不覆盖运营显式 true）
  const settings = typeof type.settings === 'string' ? JSON.parse(type.settings || '{}') : (type.settings || {});
  if (settings.writeComments !== true && settings.source !== 'comments') {
    await database('content_types')
      .where({ id: type.id })
      .update({
        settings: JSON.stringify({ ...settings, source: 'entries', writeComments: false }),
        date_updated: database.fn.now(),
      });
  }
  await ensureProductSlot(database, { siteKey, typeId: type.id });
  return type;
}

async function ensureProductSummaryType(database) {
  return ensureGlobalType(database, {
    key: 'product_summary',
    name: '产品评论摘要',
    scope: 'product',
    renderer: 'rich_text',
    settings: {
      moderation: false,
      aiPrompt:
        '给这个产品{{des}}写一个评论的摘要，要求不超过10个字，生成3-5条。评论的列表是{{pl-list}}',
    },
    fields: SUMMARY_FIELDS,
  });
}

async function ensureMerchantProfileType(database) {
  return ensureGlobalType(database, {
    key: 'merchant_profile',
    name: '商户档案',
    scope: 'global',
    renderer: 'merchant_profile',
    settings: {},
    fields: MERCHANT_FIELDS,
    fieldDefaults: {
      submit_enabled: false,
      read_enabled: true,
      login_required: false,
      read_login_required: false,
      ai_enabled: false,
      is_system: false,
      enabled: true,
    },
  });
}

/**
 * 默认数据：站点（可选维度）、全局类型/字段（不绑站渠）、内容位。
 * 只补缺；不自动写 site_channels。
 */
async function seedDefaultContent(database, env = process.env, logger) {
  await ensureSaleorChannels(database, env);
  await mergeGlobalContentTypes(database, logger);
  const siteKey = await ensureDefaultSite(database, env);
  const type = await ensureReviewType(database, siteKey);
  await ensureProductSummaryType(database);
  await ensureMerchantProfileType(database);

  logger?.info?.(`内容引擎默认数据已就绪：site=${siteKey} type=${type.key}+product_summary`);
  return { siteKey, typeId: type.id };
}

async function bootstrapContentEngine(database, env = process.env, logger) {
  await ensureContentSchema(database);
  return seedDefaultContent(database, env, logger);
}

/**
 * Directus 左侧菜单（两级）。
 *
 * 日常：扩展信息（内容列表 / 类型 / 字段）= Saleor 类比主路径。
 * 「评论运营」整组隐藏为遗留（旧表 / 自动评论）；渠道挪到系统配置。
 */

function zh(name) {
  return JSON.stringify([
    {
      language: 'zh-CN',
      translation: name,
      singular: name,
      plural: name,
    },
  ]);
}

/** 顶级文件夹（与评论运营同级） */
const FOLDERS = [
  {
    collection: 'content_extend',
    icon: 'tune',
    translation: '扩展信息',
    group: null,
    sort: 1,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_files',
    icon: 'folder',
    translation: '文件内容',
    group: null,
    sort: 2,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_workflow',
    icon: 'account_tree',
    translation: '工作流',
    group: null,
    sort: 3,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'content_sys',
    icon: 'settings',
    translation: '系统配置',
    group: null,
    sort: 4,
    collapse: 'open',
    hidden: false,
  },
  {
    collection: 'comment_system',
    icon: 'comment',
    translation: '评论运营（遗留）',
    group: null,
    sort: 98,
    collapse: 'closed',
    hidden: true,
  },
  // 旧的「内容管理 / 系统」外壳：隐藏，避免套娃
  {
    collection: 'content_engine',
    icon: 'schema',
    translation: '内容管理',
    group: null,
    sort: 99,
    collapse: 'closed',
    hidden: true,
  },
  {
    collection: 'system_settings',
    icon: 'settings',
    translation: '系统',
    group: null,
    sort: 100,
    collapse: 'closed',
    hidden: true,
  },
];

const ITEMS = [
  // 扩展信息（主路径）
  { collection: 'content_entries', group: 'content_extend', sort: 1, translation: '内容列表' },
  { collection: 'content_types', group: 'content_extend', sort: 2, translation: '内容类型' },
  { collection: 'content_fields', group: 'content_extend', sort: 3, translation: '内容字段' },

  // 文件内容
  { collection: 'media_files', group: 'content_files', sort: 1, translation: '媒体库' },
  { collection: 'content_text_assets', group: 'content_files', sort: 2, translation: '文本库' },

  // 工作流
  {
    collection: 'content_models',
    group: 'content_workflow',
    sort: 1,
    translation: 'AI生成',
  },
  {
    collection: 'content_ai_jobs',
    group: 'content_workflow',
    sort: 2,
    translation: 'AI任务表',
    hidden: true,
  },

  // 系统配置：OIDC + AI 日志；站点/渠道不绑内容模型，侧栏隐藏
  { collection: 'app_settings', group: 'content_sys', sort: 1, translation: 'OIDC' },
  {
    collection: 'content_ai_logs',
    group: 'content_sys',
    sort: 2,
    translation: 'AI日志',
  },
  {
    collection: 'comment_users',
    group: 'content_sys',
    sort: 3,
    translation: '用户邮箱',
  },
  { collection: 'sites', group: 'content_sys', sort: 3, translation: '站点列表', hidden: true },
  { collection: 'channels', group: 'content_sys', sort: 4, translation: '渠道', hidden: true },

  // 遗留评论运营（整组隐藏）
  { collection: 'products', group: 'comment_system', sort: 1, translation: '产品', hidden: true },
  { collection: 'comment_manager', group: 'comment_system', sort: 3, translation: '评论', hidden: true },
  { collection: 'ai_summaries', group: 'comment_system', sort: 4, translation: 'AI 摘要', hidden: true },

  // 进阶项隐藏
  { collection: 'site_channels', group: 'content_extend', sort: 90, translation: '站点渠道（遗留）', hidden: true },
  { collection: 'content_slots', group: 'content_extend', sort: 91, translation: '内容位', hidden: true },
  { collection: 'content_categories', group: 'content_extend', sort: 92, translation: '内容分类', hidden: true },
  { collection: 'content_tags', group: 'content_extend', sort: 93, translation: '内容标签', hidden: true },
  { collection: 'content_api_keys', group: 'content_extend', sort: 94, translation: 'API Keys', hidden: true },
];

async function upsertFolder(database, folder) {
  const existing = await database('directus_collections')
    .where({ collection: folder.collection })
    .first();
  const payload = {
    icon: folder.icon || 'folder',
    note: folder.note || null,
    hidden: folder.hidden === true,
    singleton: false,
    translations: zh(folder.translation),
    accountability: 'all',
    // Directus REST 对 group=null 常常不生效；bootstrap 走 DB 必须显式置空
    group: folder.group ?? null,
    collapse: folder.collapse || 'open',
    sort: folder.sort ?? null,
  };
  if (existing) {
    await database('directus_collections')
      .where({ collection: folder.collection })
      .update(payload);
  } else {
    await database('directus_collections').insert({
      collection: folder.collection,
      ...payload,
    });
  }
}

async function ensureCollectionRow(database, collection) {
  const existing = await database('directus_collections')
    .where({ collection })
    .first();
  if (existing) return existing;
  const hasTable = await database.schema.hasTable(collection);
  if (!hasTable) return null;
  await database('directus_collections').insert({
    collection,
    icon: 'box',
    hidden: false,
    singleton: false,
    accountability: 'all',
    collapse: 'open',
  });
  return database('directus_collections').where({ collection }).first();
}

async function patchItem(database, item) {
  const row = await ensureCollectionRow(database, item.collection);
  if (!row) return;
  await database('directus_collections')
    .where({ collection: item.collection })
    .update({
      group: item.group,
      sort: item.sort,
      hidden: item.hidden === true,
      translations: zh(item.translation),
      collapse: 'open',
    });
}

async function bootstrapContentNav(database, logger) {
  try {
    const has = await database.schema.hasTable('directus_collections');
    if (!has) {
      logger?.warn?.('directus_collections 不存在，跳过菜单 bootstrap');
      return;
    }

    for (const folder of FOLDERS) {
      await upsertFolder(database, folder);
    }
    for (const item of ITEMS) {
      await patchItem(database, item);
    }
    logger?.info?.(
      '左侧菜单已优化为两级：评论运营 / 扩展信息 / 文件内容 / 工作流 / 系统配置',
    );
  } catch (error) {
    logger?.error?.(error, '内容导航 bootstrap 失败');
  }
}

function normalizeFolder(value) {
  let folder = cleanString(value || '/', 255) || '/';
  if (!folder.startsWith('/')) folder = `/${folder}`;
  folder = folder.replace(/\/{2,}/g, '/');
  if (folder.length > 1 && folder.endsWith('/')) folder = folder.slice(0, -1);
  return folder || '/';
}

function pickRandom(arr) {
  if (!arr?.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

/** 媒体库：按站点/文件夹列出 */
async function listMediaFiles(
  database,
  { siteKey, folder, search, limit = 60 } = {},
) {
  let q = database('media_files')
    .select('id', 'url', 'type', 'title', 'folder', 'site_key', 'date_created')
    .orderBy('date_created', 'desc')
    .limit(Math.min(Math.max(Number(limit) || 60, 1), 200));

  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  if (folder) q = q.where('folder', normalizeFolder(folder));
  if (search) q = q.where('title', 'ilike', `%${cleanString(search, 120)}%`);
  return q;
}

/** 媒体库已有文件夹（去重） */
async function listMediaFolders(database, { siteKey } = {}) {
  let q = database('media_files').distinct('folder').orderBy('folder', 'asc');
  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  const rows = await q;
  const folders = rows.map((row) => row.folder || '/');
  // 默认 COS 素材目录
  if (!folders.includes('/Media')) folders.unshift('/Media');
  if (!folders.includes('/')) folders.unshift('/');
  return [...new Set(folders)];
}

async function insertMediaFile(
  database,
  { url, type = 'image', title, folder = '/Media', siteKey = null },
) {
  const result = await database('media_files')
    .insert({
      url,
      type,
      title: title || null,
      folder: normalizeFolder(folder),
      site_key: siteKey || null,
    })
    .returning(['id', 'url', 'type', 'title', 'folder', 'site_key', 'date_created']);
  return result[0] || null;
}

/** 从媒体文件夹随机抽一张 */
async function pickRandomMedia(database, { siteKey, folder }) {
  const normalized = normalizeFolder(folder || '/');
  let q = database('media_files').where('folder', normalized);
  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  const row = await q.orderByRaw('random()').first();
  return row?.url || null;
}

/** 文本库列表 */
async function listTextAssets(
  database,
  { siteKey, folder, search, limit = 100 } = {},
) {
  let q = database('content_text_assets')
    .select('id', 'site_key', 'folder', 'title', 'body', 'enabled', 'date_created', 'date_updated')
    .orderBy('date_updated', 'desc')
    .limit(Math.min(Math.max(Number(limit) || 100, 1), 500));

  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  if (folder) q = q.where('folder', normalizeFolder(folder));
  if (search) {
    const term = `%${cleanString(search, 120)}%`;
    q = q.andWhere(function whereSearch() {
      this.where('title', 'ilike', term).orWhere('body', 'ilike', term);
    });
  }
  return q;
}

async function listTextFolders(database, { siteKey } = {}) {
  let q = database('content_text_assets').distinct('folder').orderBy('folder', 'asc');
  if (siteKey) {
    q = q.andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    });
  }
  const rows = await q;
  const folders = rows.map((row) => row.folder || '/');
  if (!folders.includes('/')) folders.unshift('/');
  return [...new Set(folders)];
}

async function upsertTextAsset(
  database,
  { id, siteKey, folder = '/', title, body, enabled = true },
) {
  const payload = {
    site_key: siteKey || null,
    folder: normalizeFolder(folder),
    title: cleanString(title, 255) || null,
    body: String(body ?? ''),
    enabled: enabled !== false,
    date_updated: database.fn.now(),
  };
  if (!payload.body.trim()) {
    throw new Error('文本内容不能为空');
  }
  if (id) {
    await database('content_text_assets').where({ id }).update(payload);
    return database('content_text_assets').where({ id }).first();
  }
  const result = await database('content_text_assets')
    .insert({
      ...payload,
      date_created: database.fn.now(),
    })
    .returning('*');
  return result[0];
}

async function deleteTextAsset(database, id) {
  await database('content_text_assets').where({ id }).del();
}

/**
 * 从文本库随机抽一段账号名。
 * body 可多行：优先按行拆；否则整段作为一个值。
 */
async function pickRandomAccountText(database, { siteKey, folder }) {
  const normalized = normalizeFolder(folder || '/');
  const row = await database('content_text_assets')
    .where({ folder: normalized, enabled: true })
    .andWhere(function whereSite() {
      if (siteKey) this.where('site_key', siteKey).orWhereNull('site_key');
    })
    .orderByRaw('random()')
    .first();
  if (!row?.body) return null;
  const lines = String(row.body)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return pickRandom(lines.length ? lines : [String(row.body).trim()]);
}

/** 时间抖动：now - random([minSec, maxSec]) */
function jitteredTimestamp({ minSec = 3600, maxSec = 86400 } = {}) {
  const min = Math.max(0, Number(minSec) || 0);
  const max = Math.max(min, Number(maxSec) || min);
  const offset = min + Math.floor(Math.random() * (max - min + 1));
  return new Date(Date.now() - offset * 1000).toISOString();
}

/**
 * AI 任务：按对方口径不绑站/渠，定时请求「数据接口」拿产品 JSON。
 * 期望单条大致形态：
 * {
 *   id: "domain-channel-productSlug",
 *   domain, channel, product|productSku|sku,
 *   name?, title?, description|des?, Specifications|specifications?,
 *   language?, locale?
 * }
 */

function buildProductAliasId$1({ domain, channel, productSku }) {
  return [domain, channel, productSku].map((part) => String(part || '').trim()).join('-');
}

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

function explainFetchError$1(error, { what, target } = {}) {
  const cause = error?.cause;
  const bits = [error?.message, cause?.message, cause?.code, cause?.errno]
    .filter(Boolean)
    .map(String);
  const raw = bits.join('；');
  const lower = raw.toLowerCase();
  const where = target ? `（${target}）` : '';
  if (error?.name === 'AbortError') return `${what}超时（超过 20 秒）${where}`;
  if (lower.includes('enotfound') || lower.includes('getaddrinfo')) {
    return `${what}失败：域名解析不到${where}`;
  }
  if (lower.includes('econnrefused')) {
    return `${what}失败：连接被拒绝${where}`;
  }
  if (lower.includes('certificate') || lower.includes('tls') || lower.includes('ssl')) {
    return `${what}失败：HTTPS/证书异常${where}`;
  }
  if (
    lower.includes('other side closed') ||
    lower.includes('socket') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return `${what}失败：网络断开或不稳${where}。细节：${raw || 'fetch failed'}`;
  }
  return `${what}失败${where}：${raw || error?.message || '未知错误'}`;
}

function normalizeDomain$1(domain) {
  return cleanString(domain || '', 255)
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

function localeFromLanguage(language, fallback = 'en') {
  const text = String(language || '').trim().toLowerCase();
  if (!text) return fallback;
  if (/^[a-z]{2}([-_][a-z]{2})?$/.test(text)) return text.split(/[-_]/)[0];
  const map = {
    english: 'en',
    japanese: 'ja',
    日语: 'ja',
    日本語: 'ja',
    polish: 'pl',
    波兰语: 'pl',
    german: 'de',
    德语: 'de',
    french: 'fr',
    spanish: 'es',
    italian: 'it',
    hungarian: 'hu',
    chinese: 'zh',
    中文: 'zh',
  };
  return map[text] || fallback;
}

/** 把数据接口返回的一条 JSON 规范成工作流内部产品上下文 */
function normalizeDataApiProduct(raw) {
  const item = asObject(raw);
  const domain = normalizeDomain$1(item.domain);
  const channel = cleanString(item.channel || item.channel_slug || '', 128);
  const productSku = cleanString(
    item.product || item.productSku || item.product_sku || item.sku || '',
    255,
  );
  const locale =
    cleanString(item.locale || item.lang || '', 16) ||
    localeFromLanguage(item.language, 'en');
  const specs = asObject(item.Specifications ?? item.specifications);
  const name = cleanString(item.name || item.title || productSku, 255) || productSku;
  const description = String(item.description ?? item.des ?? '');
  const id =
    cleanString(item.id, 512) ||
    buildProductAliasId$1({ domain, channel, productSku });

  return {
    id,
    domain,
    name,
    title: name,
    thumbnail: item.thumbnail || null,
    description,
    des: description,
    Specifications: specs,
    specifications: specs,
    language: item.language || langName(locale),
    locale,
    channel,
    product: productSku,
    productSku,
    sku: productSku,
    entryKey: {
      site: null,
      channel,
      productSku,
      locale,
    },
    raw: item,
  };
}

function extractItems(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.products)) return payload.products;
  return null;
}

/**
 * 请求任务配置的数据接口，拿 N 条产品。
 * 支持 POST { count } + 密码头；也兼容 GET ?n=
 */
async function fetchProductsFromDataApi({
  url,
  password,
  count = 5,
  timeoutMs = 20000,
} = {}) {
  const endpoint = cleanString(url, 2000);
  if (!endpoint) {
    throw Object.assign(new Error('未配置数据接口地址'), { status: 400 });
  }
  const n = Math.min(Math.max(Number(count) || 5, 1), 50);
  const host = hostOf(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const secret = cleanString(password, 512);
  if (secret) {
    headers['X-Internal-Key'] = secret;
    headers.Authorization = `Bearer ${secret}`;
  }

  try {
    let response = null;
    let lastError = null;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ count: n }),
        signal: controller.signal,
      });
    } catch (error) {
      lastError = error;
    }

    // POST 网络失败 / 405/404 时再试 GET
    if (
      !response ||
      response.status === 404 ||
      response.status === 405 ||
      response.status === 501
    ) {
      try {
        const sep = endpoint.includes('?') ? '&' : '?';
        response = await fetch(`${endpoint}${sep}n=${n}&count=${n}`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...(secret
              ? { 'X-Internal-Key': secret, Authorization: `Bearer ${secret}` }
              : {}),
          },
          signal: controller.signal,
        });
      } catch (error) {
        lastError = error;
      }
    }

    if (!response) {
      throw lastError || new Error('数据接口无响应');
    }

    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.text()).slice(0, 200);
      } catch {
        /* ignore */
      }
      throw Object.assign(
        new Error(
          `数据接口返回 HTTP ${response.status}${detail ? `：${detail}` : ''}（${host}）`,
        ),
        { status: 502 },
      );
    }

    const payload = await response.json();
    const list = extractItems(payload);
    if (!list) {
      throw Object.assign(
        new Error(`数据接口返回格式不对，需要 JSON 数组或 { items: [] }（${host}）`),
        { status: 502 },
      );
    }
    if (!list.length) {
      throw Object.assign(new Error(`数据接口返回空列表（${host}）`), { status: 404 });
    }

    const products = list
      .slice(0, n)
      .map((row) => normalizeDataApiProduct(row))
      .filter((row) => row.productSku && row.domain);

    if (!products.length) {
      throw Object.assign(
        new Error(
          `数据接口有数据但缺必填字段（需要 domain + product/channel；${host}）`,
        ),
        { status: 502 },
      );
    }
    return products;
  } catch (error) {
    if (error?.status) throw error;
    throw Object.assign(
      new Error(explainFetchError$1(error, { what: '请求数据接口', target: host })),
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}

/** 按域名反查站点 key（可选；查不到则条目 site_key 留空） */
async function resolveSiteKeyByDomain(database, domain) {
  const host = normalizeDomain$1(domain);
  if (!host) return null;
  // 不用 regexp：SQL 字符串里的 ? 会被 Knex 当成绑定占位符。
  const row = await database('sites')
    .whereRaw("lower(coalesce(domain, '')) in (?, ?, ?)", [
      host,
      `https://${host}`,
      `http://${host}`,
    ])
    .orWhereRaw('lower(key) = ?', [host.split('.')[0]])
    .first();
  return row?.key || null;
}

/** 站点 */
async function getSite(database, siteKey) {
  return database('sites').where({ key: siteKey }).first();
}

/**
 * 列出某站相关渠道（可选映射）。
 * 按产品口径：不维护站点↔渠道白名单；无映射时回退为全部渠道。
 * channel 合法性由前台 URL/市场解析保证，服务端只按 Request 过滤数据。
 */
async function listSiteChannels(database, siteKey, env = process.env) {
  const rows = await database('site_channels')
    .where({ site_key: siteKey })
    .select('channel_slug');
  if (rows.length) return rows.map((row) => row.channel_slug);

  const channels = await database('channels').select('slug').orderBy('date_created', 'asc');
  return channels.map((row) => row.slug);
}

/**
 * 类型全局共享（site_key IS NULL）；支持 pinglun 等别名。
 * 迁移过渡期若仍有站点专属行，回退取任意同 key（优先全局）。
 */
async function resolveContentType(database, { siteKey, typeKey }) {
  const key = normalizeTypeKey(typeKey);
  if (!key) return null;

  const shared = await database('content_types')
    .where({ key, enabled: true })
    .whereNull('site_key')
    .first();
  if (shared) return mapTypeRow(shared);

  const row = await database('content_types')
    .where({ key, enabled: true })
    .andWhere(function whereSite() {
      this.where('site_key', siteKey).orWhereNull('site_key');
    })
    .orderByRaw('CASE WHEN site_key IS NULL THEN 0 WHEN site_key = ? THEN 1 ELSE 2 END', [
      siteKey,
    ])
    .first();
  return mapTypeRow(row);
}

/** 收集类型上来源域名（Domain，初始空数组） */
async function rememberTypeDomain(database, typeId, domain) {
  const host = cleanString(domain, 255).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!typeId || !host) return;
  const row = await database('content_types').where({ id: typeId }).first();
  if (!row) return;
  const domains = asJsonArray(row.domains);
  if (domains.includes(host)) return;
  domains.push(host);
  await database('content_types')
    .where({ id: typeId })
    .update({ domains: JSON.stringify(domains), date_updated: database.fn.now() });
}

async function listContentFields(database, typeId) {
  const rows = await database('content_fields')
    .where({ type_id: typeId })
    .orderBy('position', 'asc')
    .orderBy('date_created', 'asc');
  return rows.map(mapFieldRow);
}

/**
 * 产品页内容位。产品专属内容位优先，其次通用内容位；同一类型只保留一个。
 */
async function listContentSlots(
  database,
  { siteKey, scope = 'product', productSku, targetId },
) {
  const query = database('content_slots as s')
    .join('content_types as t', 's.type_id', 't.id')
    .where('s.site_key', siteKey)
    .where('s.scope', scope)
    .where('s.enabled', true)
    .where('t.enabled', true)
    .select(
      's.*',
      't.key as type_key',
      't.name',
      't.renderer',
      't.settings as type_settings',
    );

  const target = scope === 'product' ? productSku : targetId;
  if (target) {
    query.andWhere(function whereTarget() {
      this.whereNull('s.target_id').orWhere('s.target_id', target);
    });
  } else {
    query.whereNull('s.target_id');
  }

  const rows = await query;
  rows.sort((a, b) => {
    const aSpecific = a.target_id ? 1 : 0;
    const bSpecific = b.target_id ? 1 : 0;
    if (aSpecific !== bSpecific) return bSpecific - aSpecific;
    return (Number(a.position) || 0) - (Number(b.position) || 0);
  });

  const seen = new Set();
  const out = [];
  for (const row of rows) {
    if (seen.has(row.type_id)) continue;
    seen.add(row.type_id);
    out.push(mapSlotRow(row));
  }
  return out;
}

function mapEntryRow(row, type, fields, options = {}) {
  const raw = asObject(row.data);
  const data = readableData(fields, raw, options);
  const likes = Number(raw.likes);
  return {
    id: row.id,
    type: type.key,
    status: row.status,
    created_at: row.date_created,
    updated_at: row.date_updated,
    published_at: row.published_at || null,
    publish_at: row.publish_at || null,
    channel: row.channel_slug,
    productSku: row.product_sku,
    locale: row.locale,
    author: {
      kind: row.author_kind || (row.author_id ? 'user' : 'admin'),
      id: row.author_id || row.author_admin_id || null,
      name: row.author_name,
      avatar: row.author_avatar,
    },
    data,
    ...(Number.isFinite(likes) ? { likes } : {}),
  };
}

function applyEntryFilters(query, { typeId, siteKey, channel, productSku, siteWide, locale }) {
  query.where('type_id', typeId).andWhere(function wherePublished() {
    this.where('status', 'published').orWhere(function whereScheduled() {
      this.where('status', 'scheduled').whereRaw('publish_at IS NOT NULL AND publish_at <= NOW()');
    });
  });
  if (siteKey) query.where('site_key', siteKey);
  if (channel) {
    query.andWhere(function whereChannel() {
      this.where('channel_slug', channel).orWhereNull('channel_slug');
    });
  }
  if (siteWide) {
    query.whereNull('product_sku');
  } else if (productSku) {
    query.andWhere(function whereProduct() {
      this.where('product_sku', productSku).orWhereNull('product_sku');
    });
  }
  if (locale) {
    query.andWhere(function whereLocale() {
      this.where('locale', locale).orWhereNull('locale');
    });
  }
  return query;
}

async function listContentEntries(
  database,
  {
    type,
    fields,
    siteKey,
    channel,
    productSku,
    siteWide = false,
    locale,
    page = 1,
    pageSize = 20,
    canReadPrivate = false,
  },
) {
  const offset = (page - 1) * pageSize;
  const base = applyEntryFilters(
    database('content_entries'),
    { typeId: type.id, siteKey, channel, productSku, siteWide, locale },
  );

  const countRow = await base
    .clone()
    .count({ count: '*' })
    .first();
  const total = Number(countRow?.count ?? 0);

  const rows = await base
    .clone()
    .orderByRaw('COALESCE(published_at, date_created) DESC')
    .limit(pageSize)
    .offset(offset);

  let stats = { count: total };
  const ratingField = fields.find(
    (field) => field.key === 'rating' && field.read_enabled && field.enabled !== false,
  );
  if (ratingField) {
    const statQuery = applyEntryFilters(
      database('content_entries'),
      { typeId: type.id, siteKey, channel, productSku, siteWide, locale },
    );
    const statRow = await statQuery
      .select(
        database.raw("COUNT(*)::int AS count"),
        database.raw("AVG((data->>'rating')::numeric)::float AS avg_rating"),
      )
      .first();
    stats = {
      count: Number(statRow?.count ?? total),
      avg_rating: statRow?.avg_rating ?? null,
      rating_scale: Number(ratingField.options?.max) || 10,
    };
  }

  return {
    entries: rows.map((row) => mapEntryRow(row, type, fields, { canReadPrivate })),
    total,
    stats,
  };
}

async function createContentEntry(
  database,
  {
    type,
    siteKey,
    channel,
    productSku,
    locale,
    status,
    data,
    author,
    publishedAt = null,
    publishAt = null,
    schemaVersion = 1,
    sourceRef = null,
  },
) {
  const authorKind = author?.kind || (author?.id ? 'user' : 'admin');
  const authorId = authorKind === 'user' ? author?.id || null : null;
  const authorAdminId = authorKind === 'admin' ? author?.adminId || null : null;
  // workflow / api：不写 user/admin id，只保留 name
  // 先用 query builder 插入，再单独写 source_ref，避免 raw SQL 绑定数不一致。
  const [created] = await database('content_entries')
    .insert({
      type_id: type.id,
      site_key: siteKey,
      channel_slug: channel || null,
      product_sku: productSku || null,
      locale: locale || null,
      author_kind: authorKind,
      author_id: authorId,
      author_admin_id: authorAdminId,
      author_name: author?.name || null,
      author_avatar: author?.avatar || null,
      status,
      published_at:
        publishedAt || (status === 'published' ? new Date().toISOString() : null),
      publish_at: publishAt || null,
      data: JSON.stringify(data ?? {}),
      schema_version: schemaVersion,
    })
    .returning('*');

  if (!created || !sourceRef) return created || null;

  const ref = cleanString(sourceRef, 512) || null;
  if (!ref) return created;

  try {
    await database('content_entries').where({ id: created.id }).update({ source_ref: ref });
    created.source_ref = ref;
    return created;
  } catch (error) {
    if (error?.code !== '23505') throw error;
    // 另一个并发任务已经写入同一 source_ref：删掉本次孤儿行，按已存在处理。
    await database('content_entries').where({ id: created.id }).del();
    return null;
  }
}

async function countUserEntries(database, { typeId, siteKey, authorId }) {
  const row = await database('content_entries')
    .where({ type_id: typeId, site_key: siteKey, author_id: authorId })
    .whereIn('status', ['pending', 'published'])
    .count({ count: '*' })
    .first();
  return Number(row?.count ?? 0);
}

function normalizePagination(query) {
  const page = Math.max(Number(query?.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query?.pageSize) || 20, 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function trimParam(value, max = 255) {
  return cleanString(value, max);
}

class AiJobError extends Error {
  constructor(message, status = 400, details = []) {
    super(message);
    this.name = 'AiJobError';
    this.status = status;
    this.details = details;
  }
}

function stableHash(text) {
  let hash = 0;
  for (const char of String(text || '')) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function aiEnabledFields(fields) {
  return (fields || []).filter(
    (field) => field.enabled !== false && field.ai_enabled && !field.is_system,
  );
}

function mapJobRow(row) {
  if (!row) return null;
  const productSource = asObject(row.product_source);
  const sampleCount =
    Number(row.sample_count) ||
    Number(productSource.count) ||
    5;
  return {
    id: row.id,
    // 遗留字段：任务本身不再绑站；仅兼容旧数据
    siteKey: row.site_key || null,
    name: row.name,
    typeId: row.type_id,
    enabled: Boolean(row.enabled),
    fieldConfig: asObject(row.field_config),
    productSource,
    dataApiUrl: row.data_api_url || productSource.url || null,
    dataApiPasswordSet: Boolean(row.data_api_password || productSource.password),
    sampleCount,
    scheduleCron: row.schedule_cron || null,
    dailyLimit: Number(row.daily_limit) || 50,
    lastRunAt: row.last_run_at,
    lastError: row.last_error,
    dateCreated: row.date_created,
    dateUpdated: row.date_updated,
  };
}

async function listAiJobs(database, { siteKey = null } = {}) {
  let query = database('content_ai_jobs').orderBy('date_updated', 'desc');
  // 兼容：若传 site 只看该站遗留任务 + 全局任务
  if (siteKey) {
    query = query.where(function filterSite() {
      this.whereNull('site_key').orWhere('site_key', siteKey);
    });
  }
  const rows = await query;
  const jobs = rows.map(mapJobRow);
  if (!jobs.length) return jobs;

  // 附带最近一次运行摘要（按 started_at 倒序取每任务第一条）
  const recent = await database('content_ai_runs')
    .whereIn(
      'job_id',
      jobs.map((job) => job.id),
    )
    .orderBy('started_at', 'desc')
    .select('id', 'job_id', 'status', 'created', 'failed', 'error', 'started_at', 'finished_at');
  const byJob = new Map();
  for (const row of recent) {
    if (!byJob.has(row.job_id)) byJob.set(row.job_id, mapRunRow(row));
  }
  return jobs.map((job) => ({
    ...job,
    lastRun: byJob.get(job.id) || null,
  }));
}

function mapRunRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    jobId: row.job_id,
    jobName: row.job_name || null,
    status: row.status,
    created: Number(row.created) || 0,
    failed: Number(row.failed) || 0,
    skipped: Number(row.skipped) || 0,
    error: row.error || null,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

/** 运行日志：全局（可按任务）倒序；不再按站点筛 */
async function listAiRuns(
  database,
  { jobId = null, limit = 50, page = 1 } = {},
) {
  const pageSize = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const currentPage = Math.max(Number(page) || 1, 1);
  const base = () =>
    database('content_ai_runs as r').join('content_ai_jobs as j', 'j.id', 'r.job_id');
  const countQuery = base();
  if (jobId) countQuery.where('r.job_id', jobId);
  const totalRow = await countQuery.count({ total: 'r.id' }).first();
  const total = Number(totalRow?.total) || 0;
  let query = base()
    .select(
      'r.id',
      'r.job_id',
      'j.name as job_name',
      'r.status',
      'r.created',
      'r.failed',
      'r.skipped',
      'r.error',
      'r.started_at',
      'r.finished_at',
    )
    .orderBy('r.started_at', 'desc')
    .limit(pageSize)
    .offset((currentPage - 1) * pageSize);
  if (jobId) query = query.where('r.job_id', jobId);
  const rows = await query;
  return {
    items: rows.map(mapRunRow),
    total,
    page: currentPage,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
  };
}

async function getAiJob(database, id) {
  return mapJobRow(await database('content_ai_jobs').where({ id }).first());
}

async function getAiJobSecrets(database, id) {
  const row = await database('content_ai_jobs').where({ id }).first();
  if (!row) return null;
  const source = asObject(row.product_source);
  return {
    dataApiUrl: row.data_api_url || source.url || null,
    dataApiPassword: row.data_api_password || source.password || null,
    sampleCount: Number(row.sample_count) || Number(source.count) || 5,
  };
}

async function upsertAiJob(
  database,
  {
    id,
    name,
    typeId,
    enabled = false,
    fieldConfig = {},
    productSource = {},
    dataApiUrl = null,
    dataApiPassword = undefined,
    sampleCount = 5,
    scheduleCron = null,
    dailyLimit = 50,
  },
) {
  const url = cleanString(dataApiUrl, 2000);
  const count = Math.min(Math.max(Number(sampleCount) || 5, 1), 50);
  const source = {
    ...asObject(productSource),
    count,
    ...(url ? { url } : {}),
  };
  const payload = {
    site_key: null,
    name: cleanString(name, 255),
    type_id: typeId,
    enabled: Boolean(enabled),
    field_config: JSON.stringify(asObject(fieldConfig)),
    product_source: JSON.stringify(source),
    data_api_url: url || null,
    sample_count: count,
    schedule_cron: cleanString(scheduleCron, 64) || null,
    daily_limit: Math.min(Math.max(Number(dailyLimit) || 50, 1), 1000),
    date_updated: database.fn.now(),
  };
  // 密码：未传则保留原值；传空串可清空
  if (typeof dataApiPassword === 'string') {
    payload.data_api_password = cleanString(dataApiPassword, 512) || null;
  }
  if (!payload.name) throw new AiJobError('任务名称必填');
  if (!payload.type_id) throw new AiJobError('内容类型必填');
  if (!payload.data_api_url) throw new AiJobError('请配置数据接口地址（不绑站/渠，靠接口拉产品）');

  if (id) {
    await database('content_ai_jobs').where({ id }).update(payload);
    return getAiJob(database, id);
  }
  const result = await database('content_ai_jobs')
    .insert({
      ...payload,
      date_created: database.fn.now(),
    })
    .returning('*');
  return mapJobRow(result[0]);
}

async function deleteAiJob(database, id) {
  await database('content_ai_jobs').where({ id }).del();
}

/** {{title}} / {{language}} 等标签替换 */
function applyPromptTags(template, ctx) {
  const source = String(template ?? '');
  return source.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const value = ctx[key];
    if (value == null) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

function buildTagContext(product, locale) {
  const specs = asObject(product?.Specifications ?? product?.specifications);
  const sku = product?.entryKey?.productSku || product?.productSku || product?.sku || '';
  const ctx = {
    title: product?.title || product?.name || sku,
    name: product?.name || product?.title || sku,
    des: product?.des || product?.description || '',
    description: product?.description || product?.des || '',
    language: product?.language || langName(locale),
    lang: locale || 'en',
    locale: locale || 'en',
    sku,
    product: sku,
    productSku: sku,
    channel: product?.entryKey?.channel || product?.channel || '',
    domain: product?.domain || '',
    id: product?.id || '',
    specs,
    Specifications: specs,
    specifications: specs,
  };
  // 接口里其它简单字段也可作 {{标签}}
  const raw = asObject(product?.raw);
  for (const source of [raw, product || {}]) {
    for (const [key, value] of Object.entries(source)) {
      if (key in ctx || key === 'raw' || key === 'entryKey') continue;
      if (value == null) continue;
      if (['string', 'number', 'boolean'].includes(typeof value)) {
        ctx[key] = value;
      }
    }
  }
  return ctx;
}

function aiEndpointHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return String(url || '').slice(0, 80) || '未配置';
  }
}

/** 把底层 fetch/TLS 错误翻成可读中文 */
function explainFetchError(error, { what, target } = {}) {
  const cause = error?.cause;
  const bits = [error?.message, cause?.message, cause?.code, cause?.errno]
    .filter(Boolean)
    .map(String);
  const raw = bits.join('；');
  const lower = raw.toLowerCase();
  const where = target ? `（${target}）` : '';

  if (error?.name === 'AbortError') {
    return `${what}超时（超过 25 秒）${where}`;
  }
  if (lower.includes('enotfound') || lower.includes('getaddrinfo')) {
    return `${what}失败：域名解析不到${where}，请检查 AI 接口地址`;
  }
  if (lower.includes('econnrefused')) {
    return `${what}失败：连接被拒绝${where}，服务未启动或端口不对`;
  }
  if (
    lower.includes('certificate') ||
    lower.includes('cert ') ||
    lower.includes('tls') ||
    lower.includes('ssl') ||
    lower.includes('secure tls')
  ) {
    return `${what}失败：HTTPS/证书异常${where}`;
  }
  if (
    lower.includes('other side closed') ||
    lower.includes('socket') ||
    lower.includes('econnreset') ||
    lower.includes('und_err')
  ) {
    return `${what}失败：对端断开或网络不稳${where}。请检查代理/外网，或稍后重试`;
  }
  if (lower.includes('fetch failed')) {
    return `${what}失败：网络请求没发出去或中途断开${where}。细节：${raw || 'fetch failed'}`;
  }
  return `${what}失败${where}：${raw || error?.message || '未知错误'}`;
}

async function callAi$1(settings, messages) {
  if (!settings.ai_api_url) {
    throw new AiJobError('未配置 AI 接口：请到「系统配置 → OIDC」填写 AI API 地址与密钥', 503);
  }
  const host = aiEndpointHost(settings.ai_api_url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(settings.ai_api_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.ai_api_key ? { Authorization: `Bearer ${settings.ai_api_key}` } : {}),
      },
      body: JSON.stringify({
        model: settings.ai_model || 'gpt-4o-mini',
        messages,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.text();
        detail = body ? `：${body.slice(0, 180)}` : '';
      } catch {
        /* ignore */
      }
      throw new AiJobError(
        `调用 AI 接口失败（HTTP ${response.status}，${host}）${detail}`,
        503,
      );
    }
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new AiJobError(`AI 返回为空（${host}），请检查模型名与密钥`, 503);
    return String(content);
  } catch (error) {
    if (error instanceof AiJobError) throw error;
    throw new AiJobError(
      explainFetchError(error, { what: '调用 AI 接口', target: host }),
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}

async function callAiWithRetry(settings, messages) {
  try {
    return await callAi$1(settings, messages);
  } catch (error) {
    const message = String(error?.message || '');
    const retryable =
      error instanceof AiJobError &&
      /证书|TLS|网络|超时|断开|连接|fetch failed|ECONN|ETIMEDOUT|UND_ERR/i.test(message);
    if (!retryable) throw error;
    await new Promise((resolve) => setTimeout(resolve, 800));
    return callAi$1(settings, messages);
  }
}

function parseJsonObject$1(content) {
  const text = String(content || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

async function fillSpecialField(database, field, cfg) {
  const type = field.field_type;
  // 素材库不绑任务站点：全局（site_key 空）+ 任意站素材都可抽
  if (type === 'account' || type === 'user') {
    const folder = cfg.textFolder || cfg.folder || '/accounts';
    return pickRandomAccountText(database, { siteKey: null, folder });
  }
  if (type === 'media' || type === 'media_list') {
    const folder = cfg.mediaFolder || cfg.folder || '/';
    const url = await pickRandomMedia(database, { siteKey: null, folder });
    if (!url) return type === 'media_list' ? [] : undefined;
    return type === 'media_list' ? [url] : url;
  }
  if (type === 'datetime' || type === 'date') {
    const jitter = asObject(cfg.jitter);
    return jitteredTimestamp({
      minSec: jitter.minSec ?? cfg.minSec ?? 3600,
      maxSec: jitter.maxSec ?? cfg.maxSec ?? 86400,
    });
  }
  return undefined;
}

/**
 * 对单个产品上下文生成一条 draft 条目。
 */
async function generateWorkflowDraft(
  database,
  { job, type, fields, product, locale },
) {
  const fieldConfig = asObject(job.fieldConfig);
  const tagCtx = buildTagContext(product, locale);
  const localData = {};
  const aiFields = [];

  // 产品标识类字段从数据接口自动回填，避免 AI 生成摘要时被“产品 slug 必填”卡住。
  for (const field of fields) {
    if (['product_slug', 'productSku', 'product_sku', 'sku', 'product'].includes(field.key)) {
      localData[field.key] = tagCtx.sku;
    }
  }

  if (!aiEnabledFields(fields).length) {
    throw new AiJobError('该内容类型没有标记「允许 AI 生成」的字段', 400);
  }

  for (const field of fields) {
    if (field.enabled === false || !field.ai_enabled || field.is_system) continue;
    const cfg = asObject(fieldConfig[field.key]);
    if (['account', 'user', 'media', 'media_list', 'datetime', 'date'].includes(field.field_type)) {
      const value = await fillSpecialField(database, field, cfg);
      if (value !== undefined) localData[field.key] = value;
      continue;
    }
    aiFields.push({ field, cfg });
  }

  let aiData = {};
  if (aiFields.length) {
    const settings = await getAppSettings(database);
    const fieldSpecs = aiFields.map(({ field, cfg }) => ({
      key: field.key,
      label: field.label,
      type: field.field_type,
      required: Boolean(field.required),
      prompt: applyPromptTags(cfg.prompt || '', tagCtx),
    }));

    const system =
      '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。';
    const requiredKeys = aiFields
      .filter(({ field }) => field.required)
      .map(({ field }) => field.key);
    const user = `生成一条「${type.name}」(${type.key}) 草稿。
产品：${tagCtx.name}（SKU: ${tagCtx.sku}）
渠道：${tagCtx.channel}
域名：${tagCtx.domain}
语言：${tagCtx.language}（${locale}）
规格：${JSON.stringify(tagCtx.specs)}
字段与提示词：
${JSON.stringify(fieldSpecs, null, 2)}
要求：
1. 输出 JSON，key 必须是字段 key
2. 尽量遵循每个字段的 prompt
3. 不要编造具体价格/库存/医疗功效
4. 只输出 JSON${requiredKeys.length ? `
5. 必须包含这些 key，不能省略或换名：${requiredKeys.join(', ')}` : ''}`;

    const content = await callAiWithRetry(settings, [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);
    const parsed = parseJsonObject$1(content);
    if (!parsed) throw new AiJobError('AI 没有返回合法 JSON', 502);
    aiData = parsed;
  }

  const submitable = fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
  // 工作流允许只填 ai_enabled 字段：临时把它们当成可提交来校验
  const forValidate = fields.map((field) =>
    field.ai_enabled
      ? { ...field, submit_enabled: true }
      : field,
  );
  const validate = (data) =>
    validateSubmission(
      forValidate.filter(
        (f) => f.ai_enabled || submitable.some((s) => s.key === f.key),
      ),
      data,
    );

  let merged = { ...aiData, ...localData };
  let checked = validate(merged);

  // AI 偶尔会漏必填 key（尤其是 rating）。校验失败时带错误重试一次。
  if (!checked.ok && aiFields.length) {
    const settings = await getAppSettings(database);
    const requiredKeys = aiFields
      .filter(({ field }) => field.required)
      .map(({ field }) => field.key);
    const repair = `上一次输出没有通过字段校验。
错误：
${checked.errors.map((item) => `- ${item}`).join('\n')}
必须输出一个 JSON 对象，不能有 Markdown，不能解释。
${requiredKeys.length ? `必须包含的 key：${requiredKeys.join(', ')}。` : ''}
字段 key 和类型：
${aiFields
  .map(({ field }) => `- ${field.key} (${field.field_type})${field.required ? ' 必填' : ''}`)
  .join('\n')}
产品：${tagCtx.name}
语言：${tagCtx.language}（${locale}）
只输出修正后的完整 JSON。`;
    try {
      const repairedContent = await callAiWithRetry(settings, [
        {
          role: 'system',
          content:
            '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。',
        },
        { role: 'user', content: repair },
      ]);
      const repaired = parseJsonObject$1(repairedContent);
      if (repaired) {
        aiData = { ...aiData, ...repaired };
        merged = { ...aiData, ...localData };
        checked = validate(merged);
      }
    } catch {
      // 保留第一次的校验错误，交给下面统一报出
    }
  }

  // 评分是展示型数值，模型偶尔会漏掉；给 rating 一个稳定兜底，其他必填字段仍严格校验。
  if (!checked.ok) {
    const fallback = {};
    for (const field of forValidate) {
      if (
        field.field_type !== 'rating' ||
        !field.required ||
        !field.ai_enabled ||
        checked.data[field.key] != null
      ) {
        continue;
      }
      const options = asObject(field.options);
      const min = Number.isFinite(Number(options.min)) ? Number(options.min) : 1;
      const max = Number.isFinite(Number(options.max)) ? Number(options.max) : 10;
      const span = Math.max(max - min + 1, 1);
      fallback[field.key] =
        min + (stableHash(`${tagCtx.sku}|${tagCtx.channel}|${tagCtx.id}`) % span);
    }
    if (Object.keys(fallback).length) {
      merged = { ...merged, ...fallback };
      checked = validate(merged);
    }
  }

  if (!checked.ok) {
    throw new AiJobError('工作流草稿字段校验失败', 422, checked.errors);
  }
  if (!Object.keys(checked.data).length) {
    throw new AiJobError('工作流没有生成任何有效字段，已跳过空草稿', 422);
  }
  return checked.data;
}

/**
 * 跑一次 AI 工作流：抽 N 个产品 → 各写一条 draft。
 * 绝不 published。
 */
async function runAiJob(database, env, jobId, { force = false } = {}) {
  const job = await getAiJob(database, jobId);
  if (!job) throw new AiJobError('任务不存在', 404);
  if (!job.enabled && !force) throw new AiJobError('任务未启用', 400);

  const typeRow = await database('content_types').where({ id: job.typeId }).first();
  if (!typeRow || !typeRow.enabled) throw new AiJobError('内容类型不存在或未启用', 404);

  // 类型全局共享，不按任务站点解析
  const type = await resolveContentType(database, {
    siteKey: null,
    typeKey: typeRow.key,
  });
  const fields = await listContentFields(database, type.id);
  if (!aiEnabledFields(fields).length) {
    throw new AiJobError('该内容类型没有标记「允许 AI 生成」的字段', 400);
  }
  const secrets = await getAiJobSecrets(database, job.id);
  const dailyLimit = Math.min(Math.max(Number(job.dailyLimit) || 50, 1), 1000);
  const usedRow = await database('content_ai_runs')
    .where({ job_id: job.id })
    .where('started_at', '>=', database.raw("date_trunc('day', NOW())"))
    .sum({ created: 'created' })
    .first();
  const usedToday = Number(usedRow?.created) || 0;
  if (usedToday >= dailyLimit) {
    throw new AiJobError(`该任务今日已达到上限（${dailyLimit} 条）`, 429);
  }
  const n = Math.min(
    Math.max(Number(secrets?.sampleCount || job.sampleCount) || 5, 1),
    20,
    dailyLimit - usedToday,
  );

  const runResult = await database('content_ai_runs')
    .insert({ job_id: job.id, status: 'running' })
    .returning('*');
  const runId = runResult[0]?.id;

  let products;
  try {
    if (!secrets?.dataApiUrl) {
      throw Object.assign(new Error('任务未配置数据接口地址'), { status: 400 });
    }
    products = await fetchProductsFromDataApi({
      url: secrets.dataApiUrl,
      // 任务上旧的密码优先；新任务直接用服务端全局密钥
      password: secrets.dataApiPassword || env.CONTENT_PRODUCTS_INTERNAL_KEY || '',
      count: n,
    });
  } catch (error) {
    const msg = `拉取产品数据失败：${error.message || '未知错误'}。请检查数据接口地址与 CONTENT_PRODUCTS_INTERNAL_KEY。`;
    await database('content_ai_jobs')
      .where({ id: job.id })
      .update({ last_error: msg, date_updated: database.fn.now() });
    if (runId) {
      await database('content_ai_runs').where({ id: runId }).update({
        status: 'failed',
        error: msg,
        finished_at: database.fn.now(),
      });
    }
    throw new AiJobError(msg, error.status || 500);
  }

  const created = [];
  const errors = [];
  let skipped = 0;

  for (const product of products) {
    const locale = product.entryKey?.locale || product.locale || 'en';
    const sku = product.entryKey?.productSku || product.productSku || '未知SKU';
    const channel = product.entryKey?.channel || product.channel || '';
    try {
      const data = await generateWorkflowDraft(database, {
        job,
        type,
        fields,
        product,
        locale,
      });
      const accountField = fields.find((f) => f.field_type === 'account' && data[f.key]);
      const siteKey = await resolveSiteKeyByDomain(database, product.domain);
      if (!siteKey) {
        throw new AiJobError(
          `数据接口 domain 未匹配站点：${product.domain || '(空)'}`,
          422,
        );
      }
      if (product.domain) {
        await rememberTypeDomain(database, type.id, product.domain);
      }
      const row = await createContentEntry(database, {
        type,
        siteKey,
        channel,
        productSku: sku,
        locale,
        status: 'draft',
        data,
        sourceRef: product.id || null,
        author: {
          kind: 'workflow',
          name: accountField ? data[accountField.key] : `workflow:${job.name}`,
          avatar: null,
        },
      });
      if (!row) {
        skipped += 1;
        continue;
      }
      created.push({
        id: row.id,
        productSku: sku,
        channel,
        domain: product.domain,
        aliasId: product.id,
      });
    } catch (error) {
      const detail =
        Array.isArray(error.details) && error.details.length
          ? `（${error.details
              .slice(0, 3)
              .map((d) => d.message || d.path || JSON.stringify(d))
              .join('；')}）`
          : '';
      errors.push({
        productSku: sku,
        channel,
        error: error.message || '生成失败',
        details: error.details || [],
        display: `产品「${sku}」${channel ? `（渠道 ${channel}）` : ''}：${error.message || '生成失败'}${detail}`,
      });
    }
  }

  const errorText = errors.length
    ? errors
        .slice(0, 3)
        .map((item) => item.display || `产品「${item.productSku}」：${item.error}`)
        .join(' | ')
    : null;
  await database('content_ai_jobs')
    .where({ id: job.id })
    .update({
      last_run_at: database.fn.now(),
      last_error: errorText,
      date_updated: database.fn.now(),
    });
  if (runId) {
    await database('content_ai_runs').where({ id: runId }).update({
      status: errors.length ? 'partial' : 'done',
      created: created.length,
      failed: errors.length,
      skipped,
      error: errorText,
      finished_at: database.fn.now(),
    });
  }

  return {
    jobId: job.id,
    created: created.length,
    failed: errors.length,
    skipped,
    entries: created,
    errors,
  };
}

/** 简易 cron：支持 `m h * * *`（分 时）；`*` 表示每分钟/每小时由调用方每分钟触发后匹配 */
function parseCronNumber(value, min, max, { sunday7 = false } = {}) {
  if (value === '*') return null;
  const num = Number(value);
  if (!Number.isInteger(num)) return null;
  if (sunday7 && num === 7) return 0;
  return num >= min && num <= max ? num : null;
}

/** 解析单个 cron 段：*, 5, 1-5, 1,3,5, 星号斜杠步长 */
function cronPartMatches(part, current, min, max, opts = {}) {
  const text = String(part || '').trim();
  if (!text) return false;
  for (const item of text.split(',')) {
    const chunk = item.trim();
    if (!chunk) continue;
    if (chunk === '*') return true;
    const stepMatch = chunk.match(/^\*\/(\d+)$/);
    if (stepMatch) {
      const step = Number(stepMatch[1]);
      if (step > 0 && (current - min) % step === 0) return true;
      continue;
    }
    const rangeMatch = chunk.match(/^(\d+)-(\d+)(?:\/(\d+))?$/);
    if (rangeMatch) {
      const from = parseCronNumber(rangeMatch[1], min, max, opts);
      const to = parseCronNumber(rangeMatch[2], min, max, opts);
      const step = rangeMatch[3] ? Number(rangeMatch[3]) : 1;
      if (from == null || to == null || step < 1) continue;
      if (current >= from && current <= to && (current - from) % step === 0) return true;
      continue;
    }
    const value = parseCronNumber(chunk, min, max, opts);
    if (value === current) return true;
  }
  return false;
}

/**
 * 完整五段 cron：分 时 日 月 周。
 * 5 段之外的扩展字段忽略；服务端按本地时区执行。
 * 日/周同时受限时按标准 cron 的 OR 语义。
 */
function cronMatchesNow(cron, now = new Date()) {
  const text = cleanString(cron, 64);
  if (!text) return false;
  const parts = text.split(/\s+/);
  if (parts.length < 5) {
    // 兼容旧的两段配置（分 时）
    if (parts.length === 2) {
      return (
        cronPartMatches(parts[0], now.getMinutes(), 0, 59) &&
        cronPartMatches(parts[1], now.getHours(), 0, 23)
      );
    }
    return false;
  }
  const [minute, hour, dom, month, dow] = parts;
  if (!cronPartMatches(minute, now.getMinutes(), 0, 59)) return false;
  if (!cronPartMatches(hour, now.getHours(), 0, 23)) return false;
  if (!cronPartMatches(month, now.getMonth() + 1, 1, 12)) return false;
  const domRestricted = dom !== '*';
  const dowRestricted = dow !== '*';
  const dayOfMonthOk = cronPartMatches(dom, now.getDate(), 1, 31);
  const dayOfWeekOk = cronPartMatches(dow, now.getDay(), 0, 6, { sunday7: true });
  if (domRestricted && dowRestricted) return dayOfMonthOk || dayOfWeekOk;
  if (domRestricted) return dayOfMonthOk;
  if (dowRestricted) return dayOfWeekOk;
  return true;
}

async function runDueAiJobs(database, env, logger) {
  const rows = await database('content_ai_jobs')
    .where({ enabled: true })
    .whereNotNull('schedule_cron');
  let ran = 0;
  for (const row of rows) {
    const job = mapJobRow(row);
    if (!cronMatchesNow(job.scheduleCron)) continue;
    // 同一分钟内不重复：last_run_at 在 55 秒内则跳过
    if (job.lastRunAt) {
      const last = new Date(job.lastRunAt).getTime();
      if (Number.isFinite(last) && Date.now() - last < 55_000) continue;
    }
    try {
      const result = await runAiJob(database, env, job.id, { force: true });
      ran += 1;
      logger?.info?.(
        `内容 AI 工作流 ${job.name}：创建 ${result.created}，失败 ${result.failed}`,
      );
    } catch (error) {
      logger?.error?.(error, `内容 AI 工作流 ${job.name} 失败`);
    }
  }
  return ran;
}

var e0 = (
  { action, init, schedule, embed, filter },
  { database, logger, services, getSchema, env },
) => {
  embed('head', `<style>${STUDIO_TRIM_CSS}</style>`);
  embed('body', LOGOUT_HTML);
  embed('body', `<script>${STUDIO_TRIM_JS}<\/script>`);

  filter('settings.read', async (payload) => {
    if (Array.isArray(payload)) {
      payload[0] = trimSettings(payload[0]);
      return payload;
    }
    return trimSettings(payload);
  });

  // Logto Token 走 Authorization: Bearer，需跳过 Directus 自身 JWT 校验
  filter('authenticate', async (defaultAccountability, meta) => {
    const token = meta?.req?.token;
    if (!token) return;

    const path = String(meta?.req?.path || meta?.req?.url || '').split('?')[0];
    const method = String(meta?.req?.method || '').toUpperCase();
    const isPostComment =
      method === 'POST' && (path === '/public-api/comments' || path.endsWith('/public-api/comments'));

    if (!isPostComment) return;

    try {
      const payload = decodeJwt(token);
      if (payload.iss === 'directus') return;
    } catch {
      // 非 JWT（如占位符字符串），交给端点自行返回 401
    }

    return defaultAccountability;
  });

  const APP_SETTINGS_TEXT_FIELDS = [
    'oidc_token_url',
    'oidc_jwks_url',
    'oidc_userinfo_url',
    'oidc_issuer',
    'ai_api_url',
    'ai_api_key',
    'ai_model',
    'comment_prompt',
    'summary_prompt',
    'ai_comment_channel_slug',
  ];

  function normalizeAppSettingsPayload(payload) {
    if (!payload || typeof payload !== 'object') return payload;
    for (const key of APP_SETTINGS_TEXT_FIELDS) {
      if (payload[key] === null || payload[key] === undefined) {
        payload[key] = '';
      }
    }
    return payload;
  }

  filter('items.update', async (payload, meta) => {
    if (meta?.collection !== 'app_settings') return payload;
    const key = payload?.id ?? 'default';
    const existing = await database('app_settings').where({ id: key }).first();
    const merged = existing ? { ...existing, ...payload } : payload;
    return normalizeAppSettingsPayload(merged);
  });

  filter('items.create', async (payload, meta) => {
    if (meta?.collection !== 'app_settings') return payload;
    return normalizeAppSettingsPayload(payload);
  });

  // SKU 支持批量创建：一行一个或英文逗号分隔，已存在的自动跳过
  filter('products.items.create', async (payload, _meta, context) => {
    const raw = payload?.sku;
    if (typeof raw !== 'string') return payload;

    const skus = [...new Set(raw.split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
    if (skus.length === 0) return payload;

    const { ItemsService } = services;
    const schema = context?.schema || (await getSchema());
    const productsService = new ItemsService('products', {
      schema,
      accountability: context?.accountability ?? null,
    });

    const existingRows = await productsService.readByQuery({
      filter: { sku: { _in: skus } },
      fields: ['sku'],
      limit: -1,
    });
    const existing = new Set((existingRows || []).map((r) => r.sku));
    const toCreate = skus.filter((s) => !existing.has(s));

    if (toCreate.length === 0) {
      throw new Error('这些 SKU 已全部存在');
    }

    payload.sku = toCreate[0];
    if (toCreate.length > 1) {
      await productsService.createMany(toCreate.slice(1).map((sku) => ({ sku })));
    }
    return payload;
  });

  init('app.after', async () => {
    await database.raw(`
      CREATE TABLE IF NOT EXISTS comment_manager (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid()
      )
    `);
    await bootstrapExistingChannels(database);
    await bootstrapStudioFields(database, logger);

    try {
      await bootstrapContentEngine(database, env, logger);
    } catch (error) {
      logger?.error?.(error, '内容引擎建表/默认数据失败');
    }

    try {
      await bootstrapContentNav(database, logger);
    } catch (error) {
      logger?.error?.(error, '内容导航菜单重组失败');
    }

    try {
      await ensureAiUserPool(database, 250);
      logger?.info?.('AI 用户池已检查（目标 250）');
    } catch (error) {
      logger?.warn?.(error, '启动时补足 AI 用户池失败');
    }

    try {
      await syncSaleorProducts(database, env, logger);
    } catch (error) {
      logger?.warn?.(error, '启动时 Saleor 商品同步失败');
    }
  });

  action('items.create', async ({ collection, payload }) => {
    if (collection !== 'channels') return;
    await createCommentTable(database, payload.slug);
    try {
      const siteKey = defaultSiteKey(env);
      const site = await database('sites').where({ key: siteKey }).first();
      if (site) {
        await database('site_channels')
          .insert({ site_key: siteKey, channel_slug: payload.slug })
          .onConflict(['site_key', 'channel_slug'])
          .ignore();
      }
    } catch (error) {
      logger?.warn?.(error, '渠道 → 站点映射写入失败');
    }
  });

  action('items.update', async ({ collection, payload }) => {
    if (collection !== 'app_settings') return;
    if (payload?.saleor_sync_enabled !== true) return;
    try {
      await syncSaleorProducts(database, env, logger, { force: true });
    } catch (error) {
      logger?.error?.(error, '保存系统配置后 Saleor 同步失败');
    }
  });

  async function applyContentEntryDefaults(keys, accountability) {
    const ids = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
    if (!ids.length) return;
    let author = null;
    const userId = accountability?.user;
    if (userId) {
      const user = await database('directus_users')
        .where({ id: userId })
        .select('id', 'first_name', 'last_name', 'email')
        .first();
      if (user) {
        const name =
          [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
          user.email ||
          '管理员';
        author = { id: user.id, name };
      }
    }
    for (const id of ids) {
      const row = await database('content_entries').where({ id }).first();
      if (!row) continue;
      const patch = {};
      if (!row.author_name && author) {
        patch.author_name = author.name;
        patch.author_admin_id = author.id;
        patch.author_kind = 'admin';
      }
      if (row.status === 'published' && !row.published_at) {
        patch.published_at = database.fn.now();
      }
      if (Object.keys(patch).length) {
        await database('content_entries').where({ id }).update(patch);
      }
    }
  }

  action('content_entries.items.create', async ({ key }, context) => {
    try {
      await applyContentEntryDefaults([key], context?.accountability);
    } catch (error) {
      logger?.warn?.(error, '内容条目作者/发布时间自动填充失败');
    }
  });

  action('content_entries.items.update', async ({ keys }, context) => {
    try {
      await applyContentEntryDefaults(keys, context?.accountability);
    } catch (error) {
      logger?.warn?.(error, '内容条目作者/发布时间自动填充失败');
    }
  });

  schedule('* * * * *', async () => {
    try {
      const count = await database('content_entries')
        .where({ status: 'scheduled' })
        .whereNotNull('publish_at')
        .where('publish_at', '<=', database.fn.now())
        .update({
          status: 'published',
          published_at: database.raw('COALESCE(published_at, NOW())'),
          date_updated: database.fn.now(),
        });
      if (count) logger?.info?.(`已定时发布 ${count} 条内容`);
    } catch (error) {
      logger?.error?.(error, '内容定时发布任务失败');
    }

    try {
      await runDueAiJobs(database, env, logger);
    } catch (error) {
      logger?.error?.(error, '内容 AI 工作流定时任务失败');
    }
  });

  const pendingChannelSlugById = new Map();

  filter('items.delete', async (payload, meta) => {
    if (meta?.collection !== 'channels') return payload;
    const keys = Array.isArray(payload) ? payload : meta?.keys;
    const ids = Array.isArray(keys) ? keys : [];
    if (!ids.length) return payload;
    try {
      const rows = await database('channels').whereIn('id', ids).select('id', 'slug');
      for (const row of rows) {
        if (row?.id && row?.slug) pendingChannelSlugById.set(String(row.id), row.slug);
      }
    } catch (error) {
      logger?.warn?.(error, '删除渠道前记录 slug 失败');
    }
    return payload;
  });

  action('items.delete', async ({ collection, keys }) => {
    if (collection === 'channels') {
      const slugs = new Set();
      for (const id of keys || []) {
        const key = String(id);
        const cached = pendingChannelSlugById.get(key);
        if (cached) {
          slugs.add(cached);
          pendingChannelSlugById.delete(key);
        }
      }
      // 兜底：若 filter 未命中，再查一次（未删干净时）
      if (!slugs.size && keys?.length) {
        const rows = await database('channels').whereIn('id', keys).select('slug');
        for (const row of rows) {
          if (row?.slug) slugs.add(row.slug);
        }
      }
      for (const slug of slugs) {
        await dropCommentTable(database, slug);
      }
      return;
    }

    if (collection === 'comment_users') {
      for (const userId of keys) {
        await deleteCommentsByUserId(database, userId);
      }
      return;
    }

    if (collection === 'products') {
      for (const productId of keys) {
        await deleteCommentsByProductId(database, productId);
      }
    }
  });

  schedule('5 0 * * *', async () => {
    try {
      await syncSaleorProducts(database, env, logger);
    } catch (error) {
      logger?.error?.(error, 'Saleor 商品定时同步失败');
    }
  });

  schedule('10 0 * * *', async () => {
    try {
      await runDailyAiComments(database, logger);
    } catch (error) {
      logger?.error?.(error, 'AI 评论任务失败（00:10）');
    }
  });

  schedule('10 12 * * *', async () => {
    try {
      await runDailyAiComments(database, logger);
    } catch (error) {
      logger?.error?.(error, 'AI 评论任务失败（12:10）');
    }
  });

  const summaryRunMarks = new Set();
  schedule('* * * * *', async () => {
    try {
      await runSummaryTasksIfDue(database, logger, summaryRunMarks);
    } catch (error) {
      logger?.error?.(error, 'AI 摘要任务失败');
    }
  });
};

let jwksCache = null;
let jwksUrlCache = '';

async function getJwks(jwksUrl) {
  if (!jwksUrl) throw new Error('OIDC JWKS URL 未配置');
  if (jwksUrl !== jwksUrlCache) {
    jwksCache = createRemoteJWKSet(new URL(jwksUrl));
    jwksUrlCache = jwksUrl;
  }
  return jwksCache;
}

async function resolveUserFromToken(database, env, token) {
  const settings = await getAppSettings(database);
  const jwksUrl = settings.oidc_jwks_url || env.OIDC_JWKS_URL || '';
  const userInfoUrl = settings.oidc_userinfo_url || env.OIDC_USERINFO_URL || '';
  const issuer = settings.oidc_issuer || env.OIDC_ISSUER || undefined;

  const jwks = await getJwks(jwksUrl);
  const { payload } = await jwtVerify(token, jwks, { issuer });

  let email = payload.email;
  let sub = payload.sub;

  if (userInfoUrl) {
    const res = await fetch(userInfoUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const info = await res.json();
      email = info.email ?? email;
      sub = info.sub ?? sub;
    }
  }

  if (!email) throw new Error('无法从 Token 获取用户邮箱');

  let user = await database('comment_users').where({ email }).first();
  if (!user && sub) {
    user = await database('comment_users').where({ oidc_sub: sub }).first();
  }
  if (!user) {
    const [created] = await database('comment_users')
      .insert({ email, oidc_sub: sub ?? null, is_ai_user: false })
      .returning('*');
    user = created;
  } else if (sub && !user.oidc_sub) {
    await database('comment_users').where({ id: user.id }).update({ oidc_sub: sub });
    user.oidc_sub = sub;
  }

  return user;
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  const [type, token] = header.split(' ');
  if (type?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

// 评论挂件运行时：自包含浏览器脚本。
// 通过 widgetRuntime.toString() 输出为 /public-api/widget.js 的内容，
// 这样脚本里可以自由使用模板字符串而不会和外层冲突。

function widgetRuntime() {
  var SCRIPT =
    document.currentScript ||
    (function () {
      var list = document.querySelectorAll('script[src*="widget.js"]');
      return list[list.length - 1] || null;
    })();
  if (!SCRIPT) return;

  var API_BASE = SCRIPT.src.replace(/\/widget\.js(\?.*)?$/, '');
  var DEFAULT_CHANNEL = SCRIPT.getAttribute('data-channel') || '';
  var DEFAULT_LANG = SCRIPT.getAttribute('data-lang') || '';
  var PAGE_SIZE = Math.min(Math.max(Number(SCRIPT.getAttribute('data-page-size')) || 10, 1), 50);

  var I18N = {
    en: { reviews: 'reviews', verified: 'All reviews are from verified purchasers', like: 'Helpful', prev: 'Prev', next: 'Next', none: 'No reviews yet', summary: 'Summary' },
    ja: { reviews: '件のレビュー', verified: 'すべて購入者によるレビューです', like: '役に立った', prev: '前へ', next: '次へ', none: 'まだレビューはありません', summary: 'まとめ' },
    zh: { reviews: '条评论', verified: '全部来自已购买用户', like: '有用', prev: '上一页', next: '下一页', none: '暂无评论', summary: '摘要' },
    pl: { reviews: 'opinii', verified: 'Wszystkie opinie pochodzą od zweryfikowanych kupujących', like: 'Pomocne', prev: 'Poprzednia', next: 'Następna', none: 'Brak opinii', summary: 'Podsumowanie' },
  };

  // 界面文案语言；content 过滤用 data-lang，界面用 data-ui-lang
  function pickUiLang(filterLang, channel) {
    if (filterLang && I18N[filterLang]) return filterLang;
    if (/jp/i.test(channel)) return 'ja';
    if (/pl|poland|eu/i.test(channel)) return 'pl';
    return 'en';
  }

  function reviewCountLabel(n, t, lang) {
    n = Number(n) || 0;
    if (lang === 'pl') {
      if (n === 1) return '1 opinia';
      var mod10 = n % 10;
      var mod100 = n % 100;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return n + ' opinie';
      return n + ' opinii';
    }
    if (lang === 'zh') return n + ' ' + t.reviews;
    if (lang === 'ja') return n + t.reviews;
    return n + ' ' + t.reviews;
  }

  function maskUser(id) {
    if (!id) return 'u***';
    return id.length <= 8 ? 'u***' : id.slice(0, 4) + '***';
  }

  function displayName(it) {
    if (it.user_email) return it.user_email;
    return maskUser(it.user_id);
  }

  var STAR_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.7 6.2 6.7.6-5.1 4.4 1.5 6.5L12 16.9 6.2 20.3l1.5-6.5L2.6 9.4l6.7-.6L12 2.6z"/></svg>';

  function toStars(rating10) {
    var n = Math.min(5, Math.max(0, Math.round(Number(rating10) / 2)));
    var html = '<span class="stars-row">';
    for (var i = 1; i <= 5; i++) {
      html += '<i class="st' + (i <= n ? ' on' : '') + '">' + STAR_SVG + '</i>';
    }
    return html + '</span>';
  }

  function fmtDate(iso, lang) {
    try {
      var loc = lang === 'ja' ? 'ja-JP' : lang === 'zh' ? 'zh-CN' : lang === 'pl' ? 'pl-PL' : 'en-US';
      return new Intl.DateTimeFormat(loc, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso));
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  function api(path, opts) {
    return fetch(API_BASE + path, opts).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  var CSS =
    ':host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#222;display:block}' +
    '*{box-sizing:border-box}' +
    '.hd{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;margin-bottom:12px}' +
    '.hd .cnt{font-size:17px;font-weight:700}' +
    '.hd .avg{color:#ffb020;font-weight:800;font-size:1.15rem}' +
    '.stars-row{display:inline-flex;align-items:center;gap:2px}' +
    '.st{display:inline-flex;width:18px;height:18px;color:rgba(255,176,32,.28)}' +
    '.st svg{width:100%;height:100%;fill:currentColor;display:block}' +
    '.st.on{color:#ffb020;filter:drop-shadow(0 0 6px rgba(255,176,32,.45))}' +
    '.verified{display:inline-flex;align-items:center;gap:6px;background:#e8f8ee;color:#15803d;font-size:12px;font-weight:600;padding:6px 12px;border-radius:999px;margin-bottom:14px}' +
    '.verified svg{width:14px;height:14px;flex:0 0 auto}' +
    '.item{padding:14px 0;border-top:1px solid #eee}' +
    '.row{display:flex;align-items:center;gap:10px}' +
    '.who{flex:1;min-width:0}' +
    '.av{width:36px;height:36px;border-radius:50%;background:#f0f0f0;display:flex;align-items:center;justify-content:center;font-size:14px;color:#888;font-weight:700;flex:0 0 auto}' +
    '.name{font-weight:600;font-size:14px}' +
    '.date{color:#999;font-size:12px;margin-top:2px}' +
    '.stars-sm{margin:8px 0;font-size:14px}' +
    '.stars-sm .st{width:15px;height:15px}' +
    '.text{font-size:14px;line-height:1.65;margin:6px 0 0}' +
    '.imgs{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}' +
    '.imgs img{width:72px;height:72px;object-fit:cover;border-radius:10px;background:#f3f3f3}' +
    '.like{display:inline-flex;align-items:center;gap:6px;border:1px solid #e3e3e3;background:#fff;border-radius:999px;padding:5px 12px;font-size:13px;color:#666;cursor:pointer;transition:all .15s;margin-left:auto;flex:0 0 auto}' +
    '.like:hover{border-color:#ffc7b0}' +
    '.like.on{color:#ff6b35;border-color:#ff6b35;background:#fff5f0}' +
    '.like svg{width:15px;height:15px;fill:currentColor}' +
    '.pg{display:flex;justify-content:center;gap:8px;margin-top:16px}' +
    '.pg button{border:1px solid #e3e3e3;background:#fff;border-radius:8px;padding:6px 14px;cursor:pointer;font-size:13px}' +
    '.pg button[disabled]{opacity:.4;cursor:default}' +
    '.none{color:#999;font-size:14px;padding:16px 0}' +
    '.sm{background:#f8f8f8;border-radius:10px;padding:12px 14px;margin-bottom:16px}' +
    '.sm b{display:block;margin-bottom:6px;font-size:13px}' +
    '.sm ul{margin:0;padding-left:18px;font-size:13px;color:#555}' +
    ':host([data-theme="dark"]){color:#f0ecff;background:transparent}' +
    ':host([data-theme="dark"]) .hd .cnt{color:#f5f2ff}' +
    ':host([data-theme="dark"]) .item{border-top-color:rgba(255,255,255,.1)}' +
    ':host([data-theme="dark"]) .av{background:linear-gradient(135deg,rgba(255,61,129,.35),rgba(90,120,255,.4));color:#fff}' +
    ':host([data-theme="dark"]) .name{color:#f5f2ff}' +
    ':host([data-theme="dark"]) .date{color:rgba(245,242,255,.55)}' +
    ':host([data-theme="dark"]) .text{color:rgba(245,242,255,.9)}' +
    ':host([data-theme="dark"]) .verified{background:rgba(22,163,74,.18);color:#86efac}' +
    ':host([data-theme="dark"]) .st{color:rgba(255,176,32,.38)}' +
    ':host([data-theme="dark"]) .st.on{color:#ffb020}' +
    ':host([data-theme="dark"]) .like{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.14);color:rgba(245,242,255,.75)}' +
    ':host([data-theme="dark"]) .like:hover{border-color:#ff6b35}' +
    ':host([data-theme="dark"]) .like.on{background:rgba(255,107,53,.15);border-color:#ff6b35;color:#ff6b35}' +
    ':host([data-theme="dark"]) .pg button{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.16);color:#f5f2ff}' +
    ':host([data-theme="dark"]) .none{color:rgba(245,242,255,.55)}' +
    ':host([data-theme="dark"]) .sm{background:rgba(255,255,255,.06)}' +
    ':host([data-theme="dark"]) .sm b{color:#f5f2ff}' +
    ':host([data-theme="dark"]) .sm ul{color:rgba(245,242,255,.75)}' +
    ':host([data-theme="dark"]) .imgs img{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1)}';

  var HEART =
    '<svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="M313.6 426.7l170.7-298.6c11.8-20.6 33.7-33.4 57.4-33.4 36.5 0 66.1 29.6 66.1 66.1v6.3l-29.9 175.6h203.6c54.6 0 98.9 44.3 98.9 98.9 0 9.5-1.4 19-4.1 28.1l-79.3 270.7c-16.5 56.4-68.3 95.2-127.1 95.2H336c-17.7 0-32-14.3-32-32V442.7c0-5.6 1.5-11.1 4.3-16z m-152.9 9.3c26.5 0 48 21.5 48 48v320c0 26.5-21.5 48-48 48s-48-21.5-48-48V484c0-26.5 21.5-48 48-48z"/></svg>';

  var SHIELD =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" fill="#16a34a"/><path d="M9.2 12.2l1.8 1.8 3.8-3.8" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function likeKey(id) { return 'lv_liked_' + id; }

  function injectJsonLd(container, sku, items, avg, count) {
    if (!items.length || !count) return;
    var data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: sku,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: Math.round((avg / 2) * 10) / 10,
        bestRating: 5,
        worstRating: 1,
        reviewCount: count,
      },
      review: items.map(function (it) {
        return {
          '@type': 'Review',
          author: { '@type': 'Person', name: displayName(it) },
          datePublished: String(it.date_created).slice(0, 10),
          reviewBody: it.content,
          reviewRating: {
            '@type': 'Rating',
            ratingValue: Math.round((it.rating / 2) * 10) / 10,
            bestRating: 5,
            worstRating: 1,
          },
        };
      }),
    };
    var old = container.__lvJsonLd;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.text = JSON.stringify(data);
    document.head.appendChild(s);
    container.__lvJsonLd = s;
  }

  function mount(container) {
    var sku = container.getAttribute('data-sku');
    if (!sku) return;
    var channel = container.getAttribute('data-channel') || DEFAULT_CHANNEL;
    if (!channel) { container.textContent = '[reviews] missing data-channel'; return; }
    // 过滤语言：data-lang；界面语言：data-ui-lang（优先）
    var filterLang = container.getAttribute('data-lang') || '';
    var uiLangAttr = container.getAttribute('data-ui-lang') || DEFAULT_LANG || filterLang || '';
    var lang = pickUiLang(uiLangAttr, channel);
    var t = I18N[lang] || I18N.en;

    var shadow = container.shadowRoot || container.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = CSS;
    var root = document.createElement('div');
    shadow.innerHTML = '';
    shadow.appendChild(style);
    shadow.appendChild(root);

    var state = { page: 1, avg: 0, count: 0, summaries: [] };

    function loadStats() {
      return api('/comments/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelSlug: channel, skus: [sku], lang: filterLang || undefined }),
      }).then(function (rows) {
        var r = (rows || []).filter(function (x) { return x.sku === sku; })[0];
        if (r) { state.avg = r.avgRating || 0; state.count = r.count || 0; }
      }).catch(function () {});
    }

    function loadSummaries() {
      return api('/comments/ai-summaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skus: [sku] }),
      }).then(function (rows) {
        var r = (rows || []).filter(function (x) { return x.sku === sku; })[0];
        state.summaries = (r && r.summaries) || [];
      }).catch(function () {});
    }

    function setHostVisible(on) {
      container.style.display = '';
      var sec = container.closest('#pd-reviews, .pd-reviews');
      if (sec) {
        sec.hidden = false;
        sec.classList.remove('is-waiting', 'is-empty');
        sec.classList.add('is-ready');
      }
      try {
        container.dispatchEvent(new CustomEvent('lv-reviews-ready', {
          bubbles: true,
          detail: { count: state.count, avg: state.avg, empty: !state.count },
        }));
      } catch (e) {}
    }

    function renderEmpty() {
      root.innerHTML =
        '<div class="hd"><span class="cnt">' + reviewCountLabel(0, t, lang) + '</span></div>' +
        '<div class="none">' + t.none + '</div>';
      setHostVisible();
    }

    function render(data) {
      var items = data.items || [];
      injectJsonLd(container, sku, items, state.avg, state.count);

      if (!state.count) {
        renderEmpty();
        return;
      }
      setHostVisible();

      var html = '';
      html += '<div class="hd"><span class="cnt">' + reviewCountLabel(state.count, t, lang) + '</span>';
      if (state.count) {
        html += '<span class="avg">' + (Math.round((state.avg / 2) * 10) / 10) + '</span>';
        html += toStars(state.avg);
      }
      html += '</div>';
      html += '<div class="verified">' + SHIELD + '<span>' + t.verified + '</span></div>';

      if (state.page === 1 && state.summaries.length) {
        html += '<div class="sm"><b>' + t.summary + '</b><ul>';
        state.summaries.forEach(function (s) { html += '<li>' + escapeHtml(s) + '</li>'; });
        html += '</ul></div>';
      }

      if (!items.length) {
        html += '<div class="none">' + t.none + '</div>';
      } else {
        items.forEach(function (it) {
          var liked = localStorage.getItem(likeKey(it.id)) === '1';
          var imgs = '';
          if (it.media_links && it.media_links.length) {
            imgs = '<div class="imgs">' + it.media_links.map(function (u) {
              return '<img src="' + escapeHtml(u) + '" loading="lazy" alt="">';
            }).join('') + '</div>';
          }
          html += '<div class="item">' +
            '<div class="row"><div class="av">' + escapeHtml(displayName(it).slice(0, 1).toUpperCase()) + '</div>' +
            '<div class="who"><div class="name">' + escapeHtml(displayName(it)) + '</div>' +
            '<div class="date">' + fmtDate(it.date_created, lang) + '</div></div>' +
            '<button class="like' + (liked ? ' on' : '') + '" data-id="' + it.id + '">' +
            HEART + '<span class="lc">' + (it.likes || 0) + '</span></button></div>' +
            '<div class="stars-sm">' + toStars(it.rating) + '</div>' +
            '<p class="text">' + escapeHtml(it.content) + '</p>' + imgs +
            '</div>';
        });

        var totalPages = data.totalPages || 1;
        if (totalPages > 1) {
          html += '<div class="pg">' +
            '<button class="prev"' + (state.page <= 1 ? ' disabled' : '') + '>' + t.prev + '</button>' +
            '<button class="next"' + (state.page >= totalPages ? ' disabled' : '') + '>' + t.next + '</button>' +
            '</div>';
        }
      }

      root.innerHTML = html;
      bind(root, channel);
    }

    function bind(el, ch) {
      el.querySelectorAll('.like').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-id');
          var liked = localStorage.getItem(likeKey(id)) === '1';
          var action = liked ? 'unlike' : 'like';
          var countEl = btn.querySelector('.lc');
          // 乐观更新
          var cur = Number(countEl.textContent) || 0;
          countEl.textContent = Math.max(0, cur + (liked ? -1 : 1));
          btn.classList.toggle('on', !liked);
          if (liked) localStorage.removeItem(likeKey(id));
          else localStorage.setItem(likeKey(id), '1');

          api('/comments/like', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channelSlug: ch, commentId: id, action: action }),
          }).then(function (r) {
            if (r && typeof r.likes === 'number') countEl.textContent = r.likes;
          }).catch(function () {
            // 回滚
            countEl.textContent = cur;
            btn.classList.toggle('on', liked);
            if (liked) localStorage.setItem(likeKey(id), '1');
            else localStorage.removeItem(likeKey(id));
          });
        });
      });
      var prev = el.querySelector('.prev');
      var next = el.querySelector('.next');
      if (prev) prev.addEventListener('click', function () { if (state.page > 1) { state.page--; load(); } });
      if (next) next.addEventListener('click', function () { state.page++; load(); });
    }

    function load() {
      var q = '?channelSlug=' + encodeURIComponent(channel) +
        '&productSku=' + encodeURIComponent(sku) +
        '&page=' + state.page + '&pageSize=' + PAGE_SIZE +
        '&sortBy=date_created&sortOrder=desc' +
        (filterLang ? '&lang=' + encodeURIComponent(filterLang) : '');
      api('/comments' + q).then(render).catch(function (e) {
        renderEmpty();
      });
    }

    Promise.all([loadStats(), loadSummaries()]).then(function () {
      if (!state.count) {
        renderEmpty();
        return;
      }
      load();
    });
  }

  function init() {
    var nodes = document.querySelectorAll('[data-lv-reviews]');
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].__lvMounted) { nodes[i].__lvMounted = true; mount(nodes[i]); }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}

const WIDGET_JS = '(' + widgetRuntime.toString() + ')();';

/**
 * 媒体地址：
 * - 上传默认写 S3/COS（MEDIA_STORAGE）
 * - 读图优先 CDN（MEDIA_CDN_BASE）
 * - 旧的 /assets/{id} 继续兼容
 */

function getUploadStorage(env = process.env) {
  const explicit = cleanString(env.MEDIA_STORAGE, 32);
  if (explicit) return explicit;

  const locations = splitCsv(env.STORAGE_LOCATIONS);
  if (locations.includes('s3')) return 's3';
  return locations[0] || 'local';
}

function getCdnBase(env = process.env) {
  return cleanString(env.MEDIA_CDN_BASE, 500).replace(/\/+$/, '');
}

function getStorageRoot(env = process.env) {
  return cleanString(env.STORAGE_S3_ROOT || '', 200).replace(/^\/+|\/+$/g, '');
}

function getAssetUrl(env, id) {
  if (!id) return null;
  const base = cleanString(env.PUBLIC_URL, 500).replace(/\/+$/, '');
  return base ? `${base}/assets/${id}` : `/assets/${id}`;
}

function isRemoteStorage(storage) {
  const value = cleanString(storage, 32).toLowerCase();
  return Boolean(value) && value !== 'local';
}

function getMediaKey(env, file) {
  if (!file) return null;
  const disk = cleanString(file.filename_disk, 500);
  const fallback = cleanString(file.id, 100);
  const key = disk || fallback;
  if (!key) return null;

  const root = getStorageRoot(env);
  if (!root) return key;
  return key.startsWith(`${root}/`) ? key : `${root}/${key}`;
}

/** 单个 directus_files 记录 → 公开 CDN 地址；没有 CDN 时回退 /assets/{id} */
function mediaUrlForFile(env, file) {
  if (!file) return null;
  if (isRemoteStorage(file.storage)) {
    const cdn = getCdnBase(env);
    if (cdn) {
      const key = getMediaKey(env, file);
      if (key) return `${cdn}/${key}`;
    }
  }
  return getAssetUrl(env, file.id);
}

/** 从 /assets/{id} 或 https://host/assets/{id} 里取 file id */
function extractAssetId(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;

  let path = text;
  try {
    path = new URL(text).pathname;
  } catch {
    // 相对路径
  }
  const match = path.match(/\/assets\/([0-9a-fA-F-]{32,40})(?:[/?#.]|$)/);
  return match?.[1] ?? null;
}

async function loadFileMap(database, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const rows = await database('directus_files')
    .whereIn('id', unique)
    .select('id', 'storage', 'filename_disk', 'filename_download', 'type');
  return new Map(rows.map((row) => [row.id, row]));
}

function rewriteLink(env, link, fileMap) {
  if (typeof link !== 'string' || !link.trim()) return link;

  const cdn = getCdnBase(env);
  if (!cdn) return link;

  // 已经是我们的 CDN 域名，保持
  if (link.startsWith(cdn)) return link;

  const id = extractAssetId(link);
  if (!id) return link;

  const file = fileMap.get(id);
  if (!file) return link;

  if (isRemoteStorage(file.storage)) {
    const key = getMediaKey(env, file);
    if (key) return `${cdn}/${key}`;
  }

  // 本地存储 / 迁移未完成：保留原地址，避免裂图
  return link;
}

/** 批量转换 rows[key]（默认 media_links），一次 DB 查询 */
async function normalizeMediaRows(database, env, rows, key = 'media_links') {
  if (!Array.isArray(rows) || !rows.length) return rows ?? [];

  const ids = [];
  for (const row of rows) {
    for (const link of parseMediaLinks(row?.[key])) {
      const id = extractAssetId(link);
      if (id) ids.push(id);
    }
  }
  if (!ids.length) return rows;

  const fileMap = await loadFileMap(database, ids);
  return rows.map((row) => {
    const list = parseMediaLinks(row?.[key]);
    if (!list.length) return row;
    return {
      ...row,
      [key]: list.map((link) => rewriteLink(env, link, fileMap)),
    };
  });
}

/** 内容引擎 entries：data.media 批量转换 */
async function normalizeEntryMedia(database, env, entries) {
  if (!Array.isArray(entries) || !entries.length) return entries ?? [];

  const ids = [];
  for (const entry of entries) {
    for (const link of parseMediaLinks(entry?.data?.media)) {
      const id = extractAssetId(link);
      if (id) ids.push(id);
    }
  }
  if (!ids.length) return entries;

  const fileMap = await loadFileMap(database, ids);
  for (const entry of entries) {
    const list = parseMediaLinks(entry?.data?.media);
    if (!list.length) continue;
    entry.data = {
      ...(entry.data || {}),
      media: list.map((link) => rewriteLink(env, link, fileMap)),
    };
  }
  return entries;
}

function getDefaultExportFromCjs (x) {
	return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, 'default') ? x['default'] : x;
}

function parseContentType$2(str) {
  if (str.length === 0)
    return;

  const params = Object.create(null);
  let i = 0;

  // Parse type
  for (; i < str.length; ++i) {
    const code = str.charCodeAt(i);
    if (TOKEN$1[code] !== 1) {
      if (code !== 47/* '/' */ || i === 0)
        return;
      break;
    }
  }
  // Check for type without subtype
  if (i === str.length)
    return;

  const type = str.slice(0, i).toLowerCase();

  // Parse subtype
  const subtypeStart = ++i;
  for (; i < str.length; ++i) {
    const code = str.charCodeAt(i);
    if (TOKEN$1[code] !== 1) {
      // Make sure we have a subtype
      if (i === subtypeStart)
        return;

      if (parseContentTypeParams(str, i, params) === undefined)
        return;
      break;
    }
  }
  // Make sure we have a subtype
  if (i === subtypeStart)
    return;

  const subtype = str.slice(subtypeStart, i).toLowerCase();

  return { type, subtype, params };
}

function parseContentTypeParams(str, i, params) {
  while (i < str.length) {
    // Consume whitespace
    for (; i < str.length; ++i) {
      const code = str.charCodeAt(i);
      if (code !== 32/* ' ' */ && code !== 9/* '\t' */)
        break;
    }

    // Ended on whitespace
    if (i === str.length)
      break;

    // Check for malformed parameter
    if (str.charCodeAt(i++) !== 59/* ';' */)
      return;

    // Consume whitespace
    for (; i < str.length; ++i) {
      const code = str.charCodeAt(i);
      if (code !== 32/* ' ' */ && code !== 9/* '\t' */)
        break;
    }

    // Ended on whitespace (malformed)
    if (i === str.length)
      return;

    let name;
    const nameStart = i;
    // Parse parameter name
    for (; i < str.length; ++i) {
      const code = str.charCodeAt(i);
      if (TOKEN$1[code] !== 1) {
        if (code !== 61/* '=' */)
          return;
        break;
      }
    }

    // No value (malformed)
    if (i === str.length)
      return;

    name = str.slice(nameStart, i);
    ++i; // Skip over '='

    // No value (malformed)
    if (i === str.length)
      return;

    let value = '';
    let valueStart;
    if (str.charCodeAt(i) === 34/* '"' */) {
      valueStart = ++i;
      let escaping = false;
      // Parse quoted value
      for (; i < str.length; ++i) {
        const code = str.charCodeAt(i);
        if (code === 92/* '\\' */) {
          if (escaping) {
            valueStart = i;
            escaping = false;
          } else {
            value += str.slice(valueStart, i);
            escaping = true;
          }
          continue;
        }
        if (code === 34/* '"' */) {
          if (escaping) {
            valueStart = i;
            escaping = false;
            continue;
          }
          value += str.slice(valueStart, i);
          break;
        }
        if (escaping) {
          valueStart = i - 1;
          escaping = false;
        }
        // Invalid unescaped quoted character (malformed)
        if (QDTEXT[code] !== 1)
          return;
      }

      // No end quote (malformed)
      if (i === str.length)
        return;

      ++i; // Skip over double quote
    } else {
      valueStart = i;
      // Parse unquoted value
      for (; i < str.length; ++i) {
        const code = str.charCodeAt(i);
        if (TOKEN$1[code] !== 1) {
          // No value (malformed)
          if (i === valueStart)
            return;
          break;
        }
      }
      value = str.slice(valueStart, i);
    }

    name = name.toLowerCase();
    if (params[name] === undefined)
      params[name] = value;
  }

  return params;
}

function parseDisposition$1(str, defDecoder) {
  if (str.length === 0)
    return;

  const params = Object.create(null);
  let i = 0;

  for (; i < str.length; ++i) {
    const code = str.charCodeAt(i);
    if (TOKEN$1[code] !== 1) {
      if (parseDispositionParams(str, i, params, defDecoder) === undefined)
        return;
      break;
    }
  }

  const type = str.slice(0, i).toLowerCase();

  return { type, params };
}

function parseDispositionParams(str, i, params, defDecoder) {
  while (i < str.length) {
    // Consume whitespace
    for (; i < str.length; ++i) {
      const code = str.charCodeAt(i);
      if (code !== 32/* ' ' */ && code !== 9/* '\t' */)
        break;
    }

    // Ended on whitespace
    if (i === str.length)
      break;

    // Check for malformed parameter
    if (str.charCodeAt(i++) !== 59/* ';' */)
      return;

    // Consume whitespace
    for (; i < str.length; ++i) {
      const code = str.charCodeAt(i);
      if (code !== 32/* ' ' */ && code !== 9/* '\t' */)
        break;
    }

    // Ended on whitespace (malformed)
    if (i === str.length)
      return;

    let name;
    const nameStart = i;
    // Parse parameter name
    for (; i < str.length; ++i) {
      const code = str.charCodeAt(i);
      if (TOKEN$1[code] !== 1) {
        if (code === 61/* '=' */)
          break;
        return;
      }
    }

    // No value (malformed)
    if (i === str.length)
      return;

    let value = '';
    let valueStart;
    let charset;
    //~ let lang;
    name = str.slice(nameStart, i);
    if (name.charCodeAt(name.length - 1) === 42/* '*' */) {
      // Extended value

      const charsetStart = ++i;
      // Parse charset name
      for (; i < str.length; ++i) {
        const code = str.charCodeAt(i);
        if (CHARSET[code] !== 1) {
          if (code !== 39/* '\'' */)
            return;
          break;
        }
      }

      // Incomplete charset (malformed)
      if (i === str.length)
        return;

      charset = str.slice(charsetStart, i);
      ++i; // Skip over the '\''

      //~ const langStart = ++i;
      // Parse language name
      for (; i < str.length; ++i) {
        const code = str.charCodeAt(i);
        if (code === 39/* '\'' */)
          break;
      }

      // Incomplete language (malformed)
      if (i === str.length)
        return;

      //~ lang = str.slice(langStart, i);
      ++i; // Skip over the '\''

      // No value (malformed)
      if (i === str.length)
        return;

      valueStart = i;

      let encode = 0;
      // Parse value
      for (; i < str.length; ++i) {
        const code = str.charCodeAt(i);
        if (EXTENDED_VALUE[code] !== 1) {
          if (code === 37/* '%' */) {
            let hexUpper;
            let hexLower;
            if (i + 2 < str.length
                && (hexUpper = HEX_VALUES$1[str.charCodeAt(i + 1)]) !== -1
                && (hexLower = HEX_VALUES$1[str.charCodeAt(i + 2)]) !== -1) {
              const byteVal = (hexUpper << 4) + hexLower;
              value += str.slice(valueStart, i);
              value += String.fromCharCode(byteVal);
              i += 2;
              valueStart = i + 1;
              if (byteVal >= 128)
                encode = 2;
              else if (encode === 0)
                encode = 1;
              continue;
            }
            // '%' disallowed in non-percent encoded contexts (malformed)
            return;
          }
          break;
        }
      }

      value += str.slice(valueStart, i);
      value = convertToUTF8$1(value, charset, encode);
      if (value === undefined)
        return;
    } else {
      // Non-extended value

      ++i; // Skip over '='

      // No value (malformed)
      if (i === str.length)
        return;

      if (str.charCodeAt(i) === 34/* '"' */) {
        valueStart = ++i;
        let escaping = false;
        // Parse quoted value
        for (; i < str.length; ++i) {
          const code = str.charCodeAt(i);
          if (code === 92/* '\\' */) {
            if (escaping) {
              valueStart = i;
              escaping = false;
            } else {
              value += str.slice(valueStart, i);
              escaping = true;
            }
            continue;
          }
          if (code === 34/* '"' */) {
            if (escaping) {
              valueStart = i;
              escaping = false;
              continue;
            }
            value += str.slice(valueStart, i);
            break;
          }
          if (escaping) {
            valueStart = i - 1;
            escaping = false;
          }
          // Invalid unescaped quoted character (malformed)
          if (QDTEXT[code] !== 1)
            return;
        }

        // No end quote (malformed)
        if (i === str.length)
          return;

        ++i; // Skip over double quote
      } else {
        valueStart = i;
        // Parse unquoted value
        for (; i < str.length; ++i) {
          const code = str.charCodeAt(i);
          if (TOKEN$1[code] !== 1) {
            // No value (malformed)
            if (i === valueStart)
              return;
            break;
          }
        }
        value = str.slice(valueStart, i);
      }

      value = defDecoder(value, 2);
      if (value === undefined)
        return;
    }

    name = name.toLowerCase();
    if (params[name] === undefined)
      params[name] = value;
  }

  return params;
}

function getDecoder$2(charset) {
  let lc;
  while (true) {
    switch (charset) {
      case 'utf-8':
      case 'utf8':
        return decoders.utf8;
      case 'latin1':
      case 'ascii': // TODO: Make these a separate, strict decoder?
      case 'us-ascii':
      case 'iso-8859-1':
      case 'iso8859-1':
      case 'iso88591':
      case 'iso_8859-1':
      case 'windows-1252':
      case 'iso_8859-1:1987':
      case 'cp1252':
      case 'x-cp1252':
        return decoders.latin1;
      case 'utf16le':
      case 'utf-16le':
      case 'ucs2':
      case 'ucs-2':
        return decoders.utf16le;
      case 'base64':
        return decoders.base64;
      default:
        if (lc === undefined) {
          lc = true;
          charset = charset.toLowerCase();
          continue;
        }
        return decoders.other.bind(charset);
    }
  }
}

const decoders = {
  utf8: (data, hint) => {
    if (data.length === 0)
      return '';
    if (typeof data === 'string') {
      // If `data` never had any percent-encoded bytes or never had any that
      // were outside of the ASCII range, then we can safely just return the
      // input since UTF-8 is ASCII compatible
      if (hint < 2)
        return data;

      data = Buffer.from(data, 'latin1');
    }
    return data.utf8Slice(0, data.length);
  },

  latin1: (data, hint) => {
    if (data.length === 0)
      return '';
    if (typeof data === 'string')
      return data;
    return data.latin1Slice(0, data.length);
  },

  utf16le: (data, hint) => {
    if (data.length === 0)
      return '';
    if (typeof data === 'string')
      data = Buffer.from(data, 'latin1');
    return data.ucs2Slice(0, data.length);
  },

  base64: (data, hint) => {
    if (data.length === 0)
      return '';
    if (typeof data === 'string')
      data = Buffer.from(data, 'latin1');
    return data.base64Slice(0, data.length);
  },

  other: (data, hint) => {
    if (data.length === 0)
      return '';
    if (typeof data === 'string')
      data = Buffer.from(data, 'latin1');
    try {
      const decoder = new TextDecoder(undefined);
      return decoder.decode(data);
    } catch {}
  },
};

function convertToUTF8$1(data, charset, hint) {
  const decode = getDecoder$2(charset);
  if (decode)
    return decode(data, hint);
}

function basename$1(path) {
  if (typeof path !== 'string')
    return '';
  for (let i = path.length - 1; i >= 0; --i) {
    switch (path.charCodeAt(i)) {
      case 0x2F: // '/'
      case 0x5C: // '\'
        path = path.slice(i + 1);
        return (path === '..' || path === '.' ? '' : path);
    }
  }
  return (path === '..' || path === '.' ? '' : path);
}

const TOKEN$1 = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
  0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

const QDTEXT = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
];

const CHARSET = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
  0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

const EXTENDED_VALUE = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
  0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

/* eslint-disable no-multi-spaces */
const HEX_VALUES$1 = [
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
   0,  1,  2,  3,  4,  5,  6,  7,  8,  9, -1, -1, -1, -1, -1, -1,
  -1, 10, 11, 12, 13, 14, 15, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, 10, 11, 12, 13, 14, 15, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
];
/* eslint-enable no-multi-spaces */

var utils = {
  basename: basename$1,
  convertToUTF8: convertToUTF8$1,
  getDecoder: getDecoder$2,
  parseContentType: parseContentType$2,
  parseDisposition: parseDisposition$1,
};

/*
  Based heavily on the Streaming Boyer-Moore-Horspool C++ implementation
  by Hongli Lai at: https://github.com/FooBarWidget/boyer-moore-horspool
*/
function memcmp(buf1, pos1, buf2, pos2, num) {
  for (let i = 0; i < num; ++i) {
    if (buf1[pos1 + i] !== buf2[pos2 + i])
      return false;
  }
  return true;
}

class SBMH {
  constructor(needle, cb) {
    if (typeof cb !== 'function')
      throw new Error('Missing match callback');

    if (typeof needle === 'string')
      needle = Buffer.from(needle);
    else if (!Buffer.isBuffer(needle))
      throw new Error(`Expected Buffer for needle, got ${typeof needle}`);

    const needleLen = needle.length;

    this.maxMatches = Infinity;
    this.matches = 0;

    this._cb = cb;
    this._lookbehindSize = 0;
    this._needle = needle;
    this._bufPos = 0;

    this._lookbehind = Buffer.allocUnsafe(needleLen);

    // Initialize occurrence table.
    this._occ = [
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen, needleLen, needleLen,
      needleLen, needleLen, needleLen, needleLen
    ];

    // Populate occurrence table with analysis of the needle, ignoring the last
    // letter.
    if (needleLen > 1) {
      for (let i = 0; i < needleLen - 1; ++i)
        this._occ[needle[i]] = needleLen - 1 - i;
    }
  }

  reset() {
    this.matches = 0;
    this._lookbehindSize = 0;
    this._bufPos = 0;
  }

  push(chunk, pos) {
    let result;
    if (!Buffer.isBuffer(chunk))
      chunk = Buffer.from(chunk, 'latin1');
    const chunkLen = chunk.length;
    this._bufPos = pos || 0;
    while (result !== chunkLen && this.matches < this.maxMatches)
      result = feed(this, chunk);
    return result;
  }

  destroy() {
    const lbSize = this._lookbehindSize;
    if (lbSize)
      this._cb(false, this._lookbehind, 0, lbSize, false);
    this.reset();
  }
}

function feed(self, data) {
  const len = data.length;
  const needle = self._needle;
  const needleLen = needle.length;

  // Positive: points to a position in `data`
  //           pos == 3 points to data[3]
  // Negative: points to a position in the lookbehind buffer
  //           pos == -2 points to lookbehind[lookbehindSize - 2]
  let pos = -self._lookbehindSize;
  const lastNeedleCharPos = needleLen - 1;
  const lastNeedleChar = needle[lastNeedleCharPos];
  const end = len - needleLen;
  const occ = self._occ;
  const lookbehind = self._lookbehind;

  if (pos < 0) {
    // Lookbehind buffer is not empty. Perform Boyer-Moore-Horspool
    // search with character lookup code that considers both the
    // lookbehind buffer and the current round's haystack data.
    //
    // Loop until
    //   there is a match.
    // or until
    //   we've moved past the position that requires the
    //   lookbehind buffer. In this case we switch to the
    //   optimized loop.
    // or until
    //   the character to look at lies outside the haystack.
    while (pos < 0 && pos <= end) {
      const nextPos = pos + lastNeedleCharPos;
      const ch = (nextPos < 0
                  ? lookbehind[self._lookbehindSize + nextPos]
                  : data[nextPos]);

      if (ch === lastNeedleChar
          && matchNeedle(self, data, pos, lastNeedleCharPos)) {
        self._lookbehindSize = 0;
        ++self.matches;
        if (pos > -self._lookbehindSize)
          self._cb(true, lookbehind, 0, self._lookbehindSize + pos, false);
        else
          self._cb(true, undefined, 0, 0, true);

        return (self._bufPos = pos + needleLen);
      }

      pos += occ[ch];
    }

    // No match.

    // There's too few data for Boyer-Moore-Horspool to run,
    // so let's use a different algorithm to skip as much as
    // we can.
    // Forward pos until
    //   the trailing part of lookbehind + data
    //   looks like the beginning of the needle
    // or until
    //   pos == 0
    while (pos < 0 && !matchNeedle(self, data, pos, len - pos))
      ++pos;

    if (pos < 0) {
      // Cut off part of the lookbehind buffer that has
      // been processed and append the entire haystack
      // into it.
      const bytesToCutOff = self._lookbehindSize + pos;

      if (bytesToCutOff > 0) {
        // The cut off data is guaranteed not to contain the needle.
        self._cb(false, lookbehind, 0, bytesToCutOff, false);
      }

      self._lookbehindSize -= bytesToCutOff;
      lookbehind.copy(lookbehind, 0, bytesToCutOff, self._lookbehindSize);
      lookbehind.set(data, self._lookbehindSize);
      self._lookbehindSize += len;

      self._bufPos = len;
      return len;
    }

    // Discard lookbehind buffer.
    self._cb(false, lookbehind, 0, self._lookbehindSize, false);
    self._lookbehindSize = 0;
  }

  pos += self._bufPos;

  const firstNeedleChar = needle[0];

  // Lookbehind buffer is now empty. Perform Boyer-Moore-Horspool
  // search with optimized character lookup code that only considers
  // the current round's haystack data.
  while (pos <= end) {
    const ch = data[pos + lastNeedleCharPos];

    if (ch === lastNeedleChar
        && data[pos] === firstNeedleChar
        && memcmp(needle, 0, data, pos, lastNeedleCharPos)) {
      ++self.matches;
      if (pos > 0)
        self._cb(true, data, self._bufPos, pos, true);
      else
        self._cb(true, undefined, 0, 0, true);

      return (self._bufPos = pos + needleLen);
    }

    pos += occ[ch];
  }

  // There was no match. If there's trailing haystack data that we cannot
  // match yet using the Boyer-Moore-Horspool algorithm (because the trailing
  // data is less than the needle size) then match using a modified
  // algorithm that starts matching from the beginning instead of the end.
  // Whatever trailing data is left after running this algorithm is added to
  // the lookbehind buffer.
  while (pos < len) {
    if (data[pos] !== firstNeedleChar
        || !memcmp(data, pos, needle, 0, len - pos)) {
      ++pos;
      continue;
    }
    data.copy(lookbehind, 0, pos, len);
    self._lookbehindSize = len - pos;
    break;
  }

  // Everything until `pos` is guaranteed not to contain needle data.
  if (pos > 0)
    self._cb(false, data, self._bufPos, pos < len ? pos : len, true);

  self._bufPos = len;
  return len;
}

function matchNeedle(self, data, pos, len) {
  const lb = self._lookbehind;
  const lbSize = self._lookbehindSize;
  const needle = self._needle;

  for (let i = 0; i < len; ++i, ++pos) {
    const ch = (pos < 0 ? lb[lbSize + pos] : data[pos]);
    if (ch !== needle[i])
      return false;
  }
  return true;
}

var sbmh = SBMH;

const { Readable, Writable: Writable$1 } = require$$0;

const StreamSearch = sbmh;

const {
  basename,
  convertToUTF8,
  getDecoder: getDecoder$1,
  parseContentType: parseContentType$1,
  parseDisposition,
} = utils;

const BUF_CRLF = Buffer.from('\r\n');
const BUF_CR = Buffer.from('\r');
const BUF_DASH = Buffer.from('-');

function noop() {}

const MAX_HEADER_PAIRS = 2000; // From node
const MAX_HEADER_SIZE = 16 * 1024; // From node (its default value)

const HPARSER_NAME = 0;
const HPARSER_PRE_OWS = 1;
const HPARSER_VALUE = 2;
class HeaderParser {
  constructor(cb) {
    this.header = Object.create(null);
    this.pairCount = 0;
    this.byteCount = 0;
    this.state = HPARSER_NAME;
    this.name = '';
    this.value = '';
    this.crlf = 0;
    this.cb = cb;
  }

  reset() {
    this.header = Object.create(null);
    this.pairCount = 0;
    this.byteCount = 0;
    this.state = HPARSER_NAME;
    this.name = '';
    this.value = '';
    this.crlf = 0;
  }

  push(chunk, pos, end) {
    let start = pos;
    while (pos < end) {
      switch (this.state) {
        case HPARSER_NAME: {
          let done = false;
          for (; pos < end; ++pos) {
            if (this.byteCount === MAX_HEADER_SIZE)
              return -1;
            ++this.byteCount;
            const code = chunk[pos];
            if (TOKEN[code] !== 1) {
              if (code !== 58/* ':' */)
                return -1;
              this.name += chunk.latin1Slice(start, pos);
              if (this.name.length === 0)
                return -1;
              ++pos;
              done = true;
              this.state = HPARSER_PRE_OWS;
              break;
            }
          }
          if (!done) {
            this.name += chunk.latin1Slice(start, pos);
            break;
          }
          // FALLTHROUGH
        }
        case HPARSER_PRE_OWS: {
          // Skip optional whitespace
          let done = false;
          for (; pos < end; ++pos) {
            if (this.byteCount === MAX_HEADER_SIZE)
              return -1;
            ++this.byteCount;
            const code = chunk[pos];
            if (code !== 32/* ' ' */ && code !== 9/* '\t' */) {
              start = pos;
              done = true;
              this.state = HPARSER_VALUE;
              break;
            }
          }
          if (!done)
            break;
          // FALLTHROUGH
        }
        case HPARSER_VALUE:
          switch (this.crlf) {
            case 0: // Nothing yet
              for (; pos < end; ++pos) {
                if (this.byteCount === MAX_HEADER_SIZE)
                  return -1;
                ++this.byteCount;
                const code = chunk[pos];
                if (FIELD_VCHAR[code] !== 1) {
                  if (code !== 13/* '\r' */)
                    return -1;
                  ++this.crlf;
                  break;
                }
              }
              this.value += chunk.latin1Slice(start, pos++);
              break;
            case 1: // Received CR
              if (this.byteCount === MAX_HEADER_SIZE)
                return -1;
              ++this.byteCount;
              if (chunk[pos++] !== 10/* '\n' */)
                return -1;
              ++this.crlf;
              break;
            case 2: { // Received CR LF
              if (this.byteCount === MAX_HEADER_SIZE)
                return -1;
              ++this.byteCount;
              const code = chunk[pos];
              if (code === 32/* ' ' */ || code === 9/* '\t' */) {
                // Folded value
                start = pos;
                this.crlf = 0;
              } else {
                if (++this.pairCount < MAX_HEADER_PAIRS) {
                  this.name = this.name.toLowerCase();
                  if (this.header[this.name] === undefined)
                    this.header[this.name] = [this.value];
                  else
                    this.header[this.name].push(this.value);
                }
                if (code === 13/* '\r' */) {
                  ++this.crlf;
                  ++pos;
                } else {
                  // Assume start of next header field name
                  start = pos;
                  this.crlf = 0;
                  this.state = HPARSER_NAME;
                  this.name = '';
                  this.value = '';
                }
              }
              break;
            }
            case 3: { // Received CR LF CR
              if (this.byteCount === MAX_HEADER_SIZE)
                return -1;
              ++this.byteCount;
              if (chunk[pos++] !== 10/* '\n' */)
                return -1;
              // End of header
              const header = this.header;
              this.reset();
              this.cb(header);
              return pos;
            }
          }
          break;
      }
    }

    return pos;
  }
}

class FileStream extends Readable {
  constructor(opts, owner) {
    super(opts);
    this.truncated = false;
    this._readcb = null;
    this.once('end', () => {
      // We need to make sure that we call any outstanding _writecb() that is
      // associated with this file so that processing of the rest of the form
      // can continue. This may not happen if the file stream ends right after
      // backpressure kicks in, so we force it here.
      this._read();
      if (--owner._fileEndsLeft === 0 && owner._finalcb) {
        const cb = owner._finalcb;
        owner._finalcb = null;
        // Make sure other 'end' event handlers get a chance to be executed
        // before busboy's 'finish' event is emitted
        process.nextTick(cb);
      }
    });
  }
  _read(n) {
    const cb = this._readcb;
    if (cb) {
      this._readcb = null;
      cb();
    }
  }
}

const ignoreData = {
  push: (chunk, pos) => {},
  destroy: () => {},
};

function callAndUnsetCb(self, err) {
  const cb = self._writecb;
  self._writecb = null;
  if (err)
    self.destroy(err);
  else if (cb)
    cb();
}

function nullDecoder(val, hint) {
  return val;
}

class Multipart extends Writable$1 {
  constructor(cfg) {
    const streamOpts = {
      autoDestroy: true,
      emitClose: true,
      highWaterMark: (typeof cfg.highWaterMark === 'number'
                      ? cfg.highWaterMark
                      : undefined),
    };
    super(streamOpts);

    if (!cfg.conType.params || typeof cfg.conType.params.boundary !== 'string')
      throw new Error('Multipart: Boundary not found');

    const boundary = cfg.conType.params.boundary;
    const paramDecoder = (typeof cfg.defParamCharset === 'string'
                            && cfg.defParamCharset
                          ? getDecoder$1(cfg.defParamCharset)
                          : nullDecoder);
    const defCharset = (cfg.defCharset || 'utf8');
    const preservePath = cfg.preservePath;
    const fileOpts = {
      autoDestroy: true,
      emitClose: true,
      highWaterMark: (typeof cfg.fileHwm === 'number'
                      ? cfg.fileHwm
                      : undefined),
    };

    const limits = cfg.limits;
    const fieldSizeLimit = (limits && typeof limits.fieldSize === 'number'
                            ? limits.fieldSize
                            : 1 * 1024 * 1024);
    const fileSizeLimit = (limits && typeof limits.fileSize === 'number'
                           ? limits.fileSize
                           : Infinity);
    const filesLimit = (limits && typeof limits.files === 'number'
                        ? limits.files
                        : Infinity);
    const fieldsLimit = (limits && typeof limits.fields === 'number'
                         ? limits.fields
                         : Infinity);
    const partsLimit = (limits && typeof limits.parts === 'number'
                        ? limits.parts
                        : Infinity);

    let parts = -1; // Account for initial boundary
    let fields = 0;
    let files = 0;
    let skipPart = false;

    this._fileEndsLeft = 0;
    this._fileStream = undefined;
    this._complete = false;
    let fileSize = 0;

    let field;
    let fieldSize = 0;
    let partCharset;
    let partEncoding;
    let partType;
    let partName;
    let partTruncated = false;

    let hitFilesLimit = false;
    let hitFieldsLimit = false;

    this._hparser = null;
    const hparser = new HeaderParser((header) => {
      this._hparser = null;
      skipPart = false;

      partType = 'text/plain';
      partCharset = defCharset;
      partEncoding = '7bit';
      partName = undefined;
      partTruncated = false;

      let filename;
      if (!header['content-disposition']) {
        skipPart = true;
        return;
      }

      const disp = parseDisposition(header['content-disposition'][0],
                                    paramDecoder);
      if (!disp || disp.type !== 'form-data') {
        skipPart = true;
        return;
      }

      if (disp.params) {
        if (disp.params.name)
          partName = disp.params.name;

        if (disp.params['filename*'])
          filename = disp.params['filename*'];
        else if (disp.params.filename)
          filename = disp.params.filename;

        if (filename !== undefined && !preservePath)
          filename = basename(filename);
      }

      if (header['content-type']) {
        const conType = parseContentType$1(header['content-type'][0]);
        if (conType) {
          partType = `${conType.type}/${conType.subtype}`;
          if (conType.params && typeof conType.params.charset === 'string')
            partCharset = conType.params.charset.toLowerCase();
        }
      }

      if (header['content-transfer-encoding'])
        partEncoding = header['content-transfer-encoding'][0].toLowerCase();

      if (partType === 'application/octet-stream' || filename !== undefined) {
        // File

        if (files === filesLimit) {
          if (!hitFilesLimit) {
            hitFilesLimit = true;
            this.emit('filesLimit');
          }
          skipPart = true;
          return;
        }
        ++files;

        if (this.listenerCount('file') === 0) {
          skipPart = true;
          return;
        }

        fileSize = 0;
        this._fileStream = new FileStream(fileOpts, this);
        ++this._fileEndsLeft;
        this.emit(
          'file',
          partName,
          this._fileStream,
          { filename,
            encoding: partEncoding,
            mimeType: partType }
        );
      } else {
        // Non-file

        if (fields === fieldsLimit) {
          if (!hitFieldsLimit) {
            hitFieldsLimit = true;
            this.emit('fieldsLimit');
          }
          skipPart = true;
          return;
        }
        ++fields;

        if (this.listenerCount('field') === 0) {
          skipPart = true;
          return;
        }

        field = [];
        fieldSize = 0;
      }
    });

    let matchPostBoundary = 0;
    const ssCb = (isMatch, data, start, end, isDataSafe) => {
retrydata:
      while (data) {
        if (this._hparser !== null) {
          const ret = this._hparser.push(data, start, end);
          if (ret === -1) {
            this._hparser = null;
            hparser.reset();
            this.emit('error', new Error('Malformed part header'));
            break;
          }
          start = ret;
        }

        if (start === end)
          break;

        if (matchPostBoundary !== 0) {
          if (matchPostBoundary === 1) {
            switch (data[start]) {
              case 45: // '-'
                // Try matching '--' after boundary
                matchPostBoundary = 2;
                ++start;
                break;
              case 13: // '\r'
                // Try matching CR LF before header
                matchPostBoundary = 3;
                ++start;
                break;
              default:
                matchPostBoundary = 0;
            }
            if (start === end)
              return;
          }

          if (matchPostBoundary === 2) {
            matchPostBoundary = 0;
            if (data[start] === 45/* '-' */) {
              // End of multipart data
              this._complete = true;
              this._bparser = ignoreData;
              return;
            }
            // We saw something other than '-', so put the dash we consumed
            // "back"
            const writecb = this._writecb;
            this._writecb = noop;
            ssCb(false, BUF_DASH, 0, 1, false);
            this._writecb = writecb;
          } else if (matchPostBoundary === 3) {
            matchPostBoundary = 0;
            if (data[start] === 10/* '\n' */) {
              ++start;
              if (parts >= partsLimit)
                break;
              // Prepare the header parser
              this._hparser = hparser;
              if (start === end)
                break;
              // Process the remaining data as a header
              continue retrydata;
            } else {
              // We saw something other than LF, so put the CR we consumed
              // "back"
              const writecb = this._writecb;
              this._writecb = noop;
              ssCb(false, BUF_CR, 0, 1, false);
              this._writecb = writecb;
            }
          }
        }

        if (!skipPart) {
          if (this._fileStream) {
            let chunk;
            const actualLen = Math.min(end - start, fileSizeLimit - fileSize);
            if (!isDataSafe) {
              chunk = Buffer.allocUnsafe(actualLen);
              data.copy(chunk, 0, start, start + actualLen);
            } else {
              chunk = data.slice(start, start + actualLen);
            }

            fileSize += chunk.length;
            if (fileSize === fileSizeLimit) {
              if (chunk.length > 0)
                this._fileStream.push(chunk);
              this._fileStream.emit('limit');
              this._fileStream.truncated = true;
              skipPart = true;
            } else if (!this._fileStream.push(chunk)) {
              if (this._writecb)
                this._fileStream._readcb = this._writecb;
              this._writecb = null;
            }
          } else if (field !== undefined) {
            let chunk;
            const actualLen = Math.min(
              end - start,
              fieldSizeLimit - fieldSize
            );
            if (!isDataSafe) {
              chunk = Buffer.allocUnsafe(actualLen);
              data.copy(chunk, 0, start, start + actualLen);
            } else {
              chunk = data.slice(start, start + actualLen);
            }

            fieldSize += actualLen;
            field.push(chunk);
            if (fieldSize === fieldSizeLimit) {
              skipPart = true;
              partTruncated = true;
            }
          }
        }

        break;
      }

      if (isMatch) {
        matchPostBoundary = 1;

        if (this._fileStream) {
          // End the active file stream if the previous part was a file
          this._fileStream.push(null);
          this._fileStream = null;
        } else if (field !== undefined) {
          let data;
          switch (field.length) {
            case 0:
              data = '';
              break;
            case 1:
              data = convertToUTF8(field[0], partCharset, 0);
              break;
            default:
              data = convertToUTF8(
                Buffer.concat(field, fieldSize),
                partCharset,
                0
              );
          }
          field = undefined;
          fieldSize = 0;
          this.emit(
            'field',
            partName,
            data,
            { nameTruncated: false,
              valueTruncated: partTruncated,
              encoding: partEncoding,
              mimeType: partType }
          );
        }

        if (++parts === partsLimit)
          this.emit('partsLimit');
      }
    };
    this._bparser = new StreamSearch(`\r\n--${boundary}`, ssCb);

    this._writecb = null;
    this._finalcb = null;

    // Just in case there is no preamble
    this.write(BUF_CRLF);
  }

  static detect(conType) {
    return (conType.type === 'multipart' && conType.subtype === 'form-data');
  }

  _write(chunk, enc, cb) {
    this._writecb = cb;
    this._bparser.push(chunk, 0);
    if (this._writecb)
      callAndUnsetCb(this);
  }

  _destroy(err, cb) {
    this._hparser = null;
    this._bparser = ignoreData;
    if (!err)
      err = checkEndState(this);
    const fileStream = this._fileStream;
    if (fileStream) {
      this._fileStream = null;
      fileStream.destroy(err);
    }
    cb(err);
  }

  _final(cb) {
    this._bparser.destroy();
    if (!this._complete)
      return cb(new Error('Unexpected end of form'));
    if (this._fileEndsLeft)
      this._finalcb = finalcb.bind(null, this, cb);
    else
      finalcb(this, cb);
  }
}

function finalcb(self, cb, err) {
  if (err)
    return cb(err);
  err = checkEndState(self);
  cb(err);
}

function checkEndState(self) {
  if (self._hparser)
    return new Error('Malformed part header');
  const fileStream = self._fileStream;
  if (fileStream) {
    self._fileStream = null;
    fileStream.destroy(new Error('Unexpected end of file'));
  }
  if (!self._complete)
    return new Error('Unexpected end of form');
}

const TOKEN = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
  0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

const FIELD_VCHAR = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
];

var multipart = Multipart;

const { Writable } = require$$0;

const { getDecoder } = utils;

class URLEncoded extends Writable {
  constructor(cfg) {
    const streamOpts = {
      autoDestroy: true,
      emitClose: true,
      highWaterMark: (typeof cfg.highWaterMark === 'number'
                      ? cfg.highWaterMark
                      : undefined),
    };
    super(streamOpts);

    let charset = (cfg.defCharset || 'utf8');
    if (cfg.conType.params && typeof cfg.conType.params.charset === 'string')
      charset = cfg.conType.params.charset;

    this.charset = charset;

    const limits = cfg.limits;
    this.fieldSizeLimit = (limits && typeof limits.fieldSize === 'number'
                           ? limits.fieldSize
                           : 1 * 1024 * 1024);
    this.fieldsLimit = (limits && typeof limits.fields === 'number'
                        ? limits.fields
                        : Infinity);
    this.fieldNameSizeLimit = (
      limits && typeof limits.fieldNameSize === 'number'
      ? limits.fieldNameSize
      : 100
    );

    this._inKey = true;
    this._keyTrunc = false;
    this._valTrunc = false;
    this._bytesKey = 0;
    this._bytesVal = 0;
    this._fields = 0;
    this._key = '';
    this._val = '';
    this._byte = -2;
    this._lastPos = 0;
    this._encode = 0;
    this._decoder = getDecoder(charset);
  }

  static detect(conType) {
    return (conType.type === 'application'
            && conType.subtype === 'x-www-form-urlencoded');
  }

  _write(chunk, enc, cb) {
    if (this._fields >= this.fieldsLimit)
      return cb();

    let i = 0;
    const len = chunk.length;
    this._lastPos = 0;

    // Check if we last ended mid-percent-encoded byte
    if (this._byte !== -2) {
      i = readPctEnc(this, chunk, i, len);
      if (i === -1)
        return cb(new Error('Malformed urlencoded form'));
      if (i >= len)
        return cb();
      if (this._inKey)
        ++this._bytesKey;
      else
        ++this._bytesVal;
    }

main:
    while (i < len) {
      if (this._inKey) {
        // Parsing key

        i = skipKeyBytes(this, chunk, i, len);

        while (i < len) {
          switch (chunk[i]) {
            case 61: // '='
              if (this._lastPos < i)
                this._key += chunk.latin1Slice(this._lastPos, i);
              this._lastPos = ++i;
              this._key = this._decoder(this._key, this._encode);
              this._encode = 0;
              this._inKey = false;
              continue main;
            case 38: // '&'
              if (this._lastPos < i)
                this._key += chunk.latin1Slice(this._lastPos, i);
              this._lastPos = ++i;
              this._key = this._decoder(this._key, this._encode);
              this._encode = 0;
              if (this._bytesKey > 0) {
                this.emit(
                  'field',
                  this._key,
                  '',
                  { nameTruncated: this._keyTrunc,
                    valueTruncated: false,
                    encoding: this.charset,
                    mimeType: 'text/plain' }
                );
              }
              this._key = '';
              this._val = '';
              this._keyTrunc = false;
              this._valTrunc = false;
              this._bytesKey = 0;
              this._bytesVal = 0;
              if (++this._fields >= this.fieldsLimit) {
                this.emit('fieldsLimit');
                return cb();
              }
              continue;
            case 43: // '+'
              if (this._lastPos < i)
                this._key += chunk.latin1Slice(this._lastPos, i);
              this._key += ' ';
              this._lastPos = i + 1;
              break;
            case 37: // '%'
              if (this._encode === 0)
                this._encode = 1;
              if (this._lastPos < i)
                this._key += chunk.latin1Slice(this._lastPos, i);
              this._lastPos = i + 1;
              this._byte = -1;
              i = readPctEnc(this, chunk, i + 1, len);
              if (i === -1)
                return cb(new Error('Malformed urlencoded form'));
              if (i >= len)
                return cb();
              ++this._bytesKey;
              i = skipKeyBytes(this, chunk, i, len);
              continue;
          }
          ++i;
          ++this._bytesKey;
          i = skipKeyBytes(this, chunk, i, len);
        }
        if (this._lastPos < i)
          this._key += chunk.latin1Slice(this._lastPos, i);
      } else {
        // Parsing value

        i = skipValBytes(this, chunk, i, len);

        while (i < len) {
          switch (chunk[i]) {
            case 38: // '&'
              if (this._lastPos < i)
                this._val += chunk.latin1Slice(this._lastPos, i);
              this._lastPos = ++i;
              this._inKey = true;
              this._val = this._decoder(this._val, this._encode);
              this._encode = 0;
              if (this._bytesKey > 0 || this._bytesVal > 0) {
                this.emit(
                  'field',
                  this._key,
                  this._val,
                  { nameTruncated: this._keyTrunc,
                    valueTruncated: this._valTrunc,
                    encoding: this.charset,
                    mimeType: 'text/plain' }
                );
              }
              this._key = '';
              this._val = '';
              this._keyTrunc = false;
              this._valTrunc = false;
              this._bytesKey = 0;
              this._bytesVal = 0;
              if (++this._fields >= this.fieldsLimit) {
                this.emit('fieldsLimit');
                return cb();
              }
              continue main;
            case 43: // '+'
              if (this._lastPos < i)
                this._val += chunk.latin1Slice(this._lastPos, i);
              this._val += ' ';
              this._lastPos = i + 1;
              break;
            case 37: // '%'
              if (this._encode === 0)
                this._encode = 1;
              if (this._lastPos < i)
                this._val += chunk.latin1Slice(this._lastPos, i);
              this._lastPos = i + 1;
              this._byte = -1;
              i = readPctEnc(this, chunk, i + 1, len);
              if (i === -1)
                return cb(new Error('Malformed urlencoded form'));
              if (i >= len)
                return cb();
              ++this._bytesVal;
              i = skipValBytes(this, chunk, i, len);
              continue;
          }
          ++i;
          ++this._bytesVal;
          i = skipValBytes(this, chunk, i, len);
        }
        if (this._lastPos < i)
          this._val += chunk.latin1Slice(this._lastPos, i);
      }
    }

    cb();
  }

  _final(cb) {
    if (this._byte !== -2)
      return cb(new Error('Malformed urlencoded form'));
    if (!this._inKey || this._bytesKey > 0 || this._bytesVal > 0) {
      if (this._inKey)
        this._key = this._decoder(this._key, this._encode);
      else
        this._val = this._decoder(this._val, this._encode);
      this.emit(
        'field',
        this._key,
        this._val,
        { nameTruncated: this._keyTrunc,
          valueTruncated: this._valTrunc,
          encoding: this.charset,
          mimeType: 'text/plain' }
      );
    }
    cb();
  }
}

function readPctEnc(self, chunk, pos, len) {
  if (pos >= len)
    return len;

  if (self._byte === -1) {
    // We saw a '%' but no hex characters yet
    const hexUpper = HEX_VALUES[chunk[pos++]];
    if (hexUpper === -1)
      return -1;

    if (hexUpper >= 8)
      self._encode = 2; // Indicate high bits detected

    if (pos < len) {
      // Both hex characters are in this chunk
      const hexLower = HEX_VALUES[chunk[pos++]];
      if (hexLower === -1)
        return -1;

      if (self._inKey)
        self._key += String.fromCharCode((hexUpper << 4) + hexLower);
      else
        self._val += String.fromCharCode((hexUpper << 4) + hexLower);

      self._byte = -2;
      self._lastPos = pos;
    } else {
      // Only one hex character was available in this chunk
      self._byte = hexUpper;
    }
  } else {
    // We saw only one hex character so far
    const hexLower = HEX_VALUES[chunk[pos++]];
    if (hexLower === -1)
      return -1;

    if (self._inKey)
      self._key += String.fromCharCode((self._byte << 4) + hexLower);
    else
      self._val += String.fromCharCode((self._byte << 4) + hexLower);

    self._byte = -2;
    self._lastPos = pos;
  }

  return pos;
}

function skipKeyBytes(self, chunk, pos, len) {
  // Skip bytes if we've truncated
  if (self._bytesKey > self.fieldNameSizeLimit) {
    if (!self._keyTrunc) {
      if (self._lastPos < pos)
        self._key += chunk.latin1Slice(self._lastPos, pos - 1);
    }
    self._keyTrunc = true;
    for (; pos < len; ++pos) {
      const code = chunk[pos];
      if (code === 61/* '=' */ || code === 38/* '&' */)
        break;
      ++self._bytesKey;
    }
    self._lastPos = pos;
  }

  return pos;
}

function skipValBytes(self, chunk, pos, len) {
  // Skip bytes if we've truncated
  if (self._bytesVal > self.fieldSizeLimit) {
    if (!self._valTrunc) {
      if (self._lastPos < pos)
        self._val += chunk.latin1Slice(self._lastPos, pos - 1);
    }
    self._valTrunc = true;
    for (; pos < len; ++pos) {
      if (chunk[pos] === 38/* '&' */)
        break;
      ++self._bytesVal;
    }
    self._lastPos = pos;
  }

  return pos;
}

/* eslint-disable no-multi-spaces */
const HEX_VALUES = [
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
   0,  1,  2,  3,  4,  5,  6,  7,  8,  9, -1, -1, -1, -1, -1, -1,
  -1, 10, 11, 12, 13, 14, 15, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, 10, 11, 12, 13, 14, 15, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
];
/* eslint-enable no-multi-spaces */

var urlencoded = URLEncoded;

const { parseContentType } = utils;

function getInstance(cfg) {
  const headers = cfg.headers;
  const conType = parseContentType(headers['content-type']);
  if (!conType)
    throw new Error('Malformed content type');

  for (const type of TYPES) {
    const matched = type.detect(conType);
    if (!matched)
      continue;

    const instanceCfg = {
      limits: cfg.limits,
      headers,
      conType,
      highWaterMark: undefined,
      fileHwm: undefined,
      defCharset: undefined,
      defParamCharset: undefined,
      preservePath: false,
    };
    if (cfg.highWaterMark)
      instanceCfg.highWaterMark = cfg.highWaterMark;
    if (cfg.fileHwm)
      instanceCfg.fileHwm = cfg.fileHwm;
    instanceCfg.defCharset = cfg.defCharset;
    instanceCfg.defParamCharset = cfg.defParamCharset;
    instanceCfg.preservePath = cfg.preservePath;
    return new type(instanceCfg);
  }

  throw new Error(`Unsupported content type: ${headers['content-type']}`);
}

// Note: types are explicitly listed here for easier bundling
// See: https://github.com/mscdex/busboy/issues/121
const TYPES = [
  multipart,
  urlencoded,
].filter(function(typemod) { return typeof typemod.detect === 'function'; });

var lib = (cfg) => {
  if (typeof cfg !== 'object' || cfg === null)
    cfg = {};

  if (typeof cfg.headers !== 'object'
      || cfg.headers === null
      || typeof cfg.headers['content-type'] !== 'string') {
    throw new Error('Missing Content-Type');
  }

  return getInstance(cfg);
};

var Busboy = /*@__PURE__*/getDefaultExportFromCjs(lib);

const UPLOAD_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

function httpUploadError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/** 解析 multipart，只收一张图片（类型/大小受限），返回内存 Buffer */
function readSingleImage(req) {
  return new Promise((resolve, reject) => {
    const busboy = Busboy({
      headers: req.headers,
      limits: { files: 1, fileSize: UPLOAD_MAX_BYTES },
    });
    let found = null;
    let failure = null;

    busboy.on('file', (field, stream, info) => {
      if (field !== 'file') {
        stream.resume();
        return;
      }
      if (!UPLOAD_ALLOWED_TYPES.includes(info.mimeType)) {
        failure = httpUploadError(400, '不支持的文件类型');
        stream.resume();
        return;
      }
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('limit', () => {
        failure = httpUploadError(400, '文件过大（最大 5MB）');
      });
      stream.on('end', () => {
        if (!failure) {
          found = {
            buffer: Buffer.concat(chunks),
            mimeType: info.mimeType,
            filename: String(info.filename || 'review.jpg').slice(0, 120),
          };
        }
      });
    });
    busboy.on('error', reject);
    busboy.on('close', () => {
      if (failure) return reject(failure);
      if (!found) return reject(httpUploadError(400, '缺少 file 字段'));
      resolve(found);
    });
    req.pipe(busboy);
  });
}

/**
 * 进程内固定窗口限流。
 *
 * 单实例足够挡住脚本刷评论；多实例部署时每个实例独立计数，
 * 需要全局严格限流再换 Redis。这里不引入新服务。
 */

const buckets = new Map();
const MAX_BUCKETS = 5000;

function cleanup(now) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function requestIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (forwarded) {
    const first = String(forwarded).split(',')[0].trim();
    if (first) return first;
  }
  return (
    req?.ip ||
    req?.socket?.remoteAddress ||
    req?.connection?.remoteAddress ||
    'unknown'
  );
}

function rateLimitConfig(env = process.env) {
  const limit = Math.max(Number(env.CONTENT_RATE_LIMIT) || 12, 1);
  const windowMs = Math.max(Number(env.CONTENT_RATE_WINDOW_MS) || 10 * 60 * 1000, 1000);
  return { limit, windowMs };
}

/**
 * @returns {{allowed: boolean, remaining: number, retryAfter: number}}
 */
function checkRateLimit(key, { limit, windowMs }) {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  cleanup(now);

  if (bucket.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(Math.ceil((bucket.resetAt - now) / 1000), 1),
    };
  }
  return {
    allowed: true,
    remaining: Math.max(limit - bucket.count, 0),
    retryAfter: 0,
  };
}

function rateLimitKey(req, scope, user) {
  const actor = user?.id || requestIp(req);
  return `${scope}:${actor}`;
}

class ContentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function maskUserId(userId) {
  const text = String(userId || '');
  if (text.length <= 8) return 'u***';
  return `${text.slice(0, 4)}***`;
}

function publicAuthorName(row) {
  return (
    maskEmailForPublic(row.user_email) ||
    maskUserId(row.user_id)
  );
}

function channelSelectSql(table, { productId, lang, channelSlug }) {
  const params = [channelSlug];
  let where = "WHERE c.status = 'published'";
  if (productId) {
    where += ' AND c.product_id = ?';
    params.push(productId);
  }
  if (lang) {
    where += ' AND c.lang = ?';
    params.push(String(lang).slice(0, 8));
  }

  const sql = `
    SELECT c.id,
           c.rating,
           c.content,
           c.media_links,
           c.likes,
           c.lang,
           c.status,
           c.date_created,
           c.user_id,
           u.email AS user_email,
           p.sku AS product_sku,
           ?::text AS channel_slug
      FROM "${table}" c
      LEFT JOIN comment_users u ON c.user_id = u.id
      LEFT JOIN products p ON c.product_id = p.id
      ${where}`;

  return { sql, params };
}

/**
 * 按站点/渠道/产品读取评论。
 * 不带 channel 时合并站点下所有渠道的 comments_{slug} 表。
 */
async function loadReviewPage(
  database,
  {
    siteKey,
    channel,
    productSku,
    lang,
    page = 1,
    pageSize = 20,
    env = process.env,
  },
) {
  const channelSlug = channel ? String(channel).trim() : '';
  const channels = channelSlug
    ? [channelSlug]
    : await listSiteChannels(database, siteKey, env);

  if (!channels.length) {
    return {
      rows: [],
      total: 0,
      avgRating: null,
      firstReviewAt: null,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      channels: [],
    };
  }

  // 指定 channel 时直接读该表；不再校验是否在站点渠道白名单内

  const sku = productSku ? String(productSku).trim() : '';
  let productId = null;
  if (sku) {
    const product = await database('products').where({ sku }).first();
    if (!product) throw new ContentError(404, '产品不存在');
    productId = product.id;
  }

  const selections = [];
  for (const slug of channels) {
    const table = await ensureChannelTable(database, slug);
    selections.push(channelSelectSql(table, { productId, lang, channelSlug: slug }));
  }

  const unionSql = selections.map((item) => item.sql).join('\nUNION ALL\n');
  const unionParams = selections.flatMap((item) => item.params);
  const offset = (page - 1) * pageSize;

  const pageResult = await database.raw(
    `SELECT * FROM (${unionSql}) x
     ORDER BY date_created DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...unionParams, pageSize, offset],
  );

  const statResult = await database.raw(
    `SELECT COUNT(*)::int AS count,
            AVG(rating)::float AS avg_rating,
            MIN(date_created) AS first_review_at,
            COUNT(*) FILTER (WHERE rating >= 9)::int AS stars_5,
            COUNT(*) FILTER (WHERE rating >= 7 AND rating < 9)::int AS stars_4,
            COUNT(*) FILTER (WHERE rating >= 5 AND rating < 7)::int AS stars_3,
            COUNT(*) FILTER (WHERE rating >= 3 AND rating < 5)::int AS stars_2,
            COUNT(*) FILTER (WHERE rating < 3)::int AS stars_1
       FROM (${unionSql}) x`,
    unionParams,
  );

  const stat = statResult.rows?.[0] ?? {};
  return {
    rows: pageResult.rows ?? [],
    total: Number(stat.count ?? 0),
    avgRating: stat.avg_rating == null ? null : Number(stat.avg_rating),
    firstReviewAt: stat.first_review_at || null,
    distribution: {
      5: Number(stat.stars_5 ?? 0),
      4: Number(stat.stars_4 ?? 0),
      3: Number(stat.stars_3 ?? 0),
      2: Number(stat.stars_2 ?? 0),
      1: Number(stat.stars_1 ?? 0),
    },
    channels,
  };
}

function mapReviewRow(row) {
  const name = publicAuthorName(row);
  const media = parseMediaLinks(row.media_links);
  return {
    id: row.id,
    type: 'product_review',
    status: row.status || 'published',
    created_at: row.date_created,
    channel: row.channel_slug,
    productSku: row.product_sku || null,
    locale: row.lang || null,
    author: {
      id: row.user_id,
      name,
      avatar: null,
    },
    data: {
      user_name: name,
      avatar: null,
      created_at: row.date_created,
      rating: Number(row.rating),
      content: row.content,
      media,
    },
    likes: Number(row.likes) || 0,
  };
}

function mapReviewRows(rows) {
  return rows.map(mapReviewRow);
}

/** 把提交的 data 转成 comments_{slug} 的列 */
function reviewSubmissionToColumns(data) {
  return {
    rating: Number(data.rating),
    content: String(data.content ?? '').trim(),
    media: Array.isArray(data.media) ? data.media : [],
  };
}

function assertReviewColumns(cols) {
  const rating = Number(cols.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 10 || !cols.content) {
    throw new ContentError(400, '评论字段配置不完整或内容为空');
  }
  return { ...cols, rating };
}

/** 双写旧评论表；返回 legacy id */
async function insertLegacyComment(
  database,
  { channel, productId, userId, cols, locale, status },
) {
  const table = await ensureChannelTable(database, channel);
  const result = await database.raw(
    `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, lang, status)
     VALUES (?, ?, ?, ?, ?::jsonb, ?, ?)
     RETURNING id`,
    [
      productId,
      userId,
      cols.rating,
      cols.content,
      JSON.stringify(cols.media),
      locale,
      status,
    ],
  );
  return result.rows?.[0]?.id || null;
}

async function userHasLegacyComment(database, { channel, productId, userId }) {
  const table = await ensureChannelTable(database, channel);
  const existing = await database.raw(
    `SELECT id FROM "${table}" WHERE product_id = ? AND user_id = ? AND status <> 'rejected' LIMIT 1`,
    [productId, userId],
  );
  return Boolean(existing.rows?.length);
}

async function attachLegacyCommentId(database, entryId, entryData, legacyId) {
  if (!legacyId) return entryData;
  const data = { ...entryData, legacy_comment_id: legacyId };
  await database('content_entries')
    .where({ id: entryId })
    .update({ data: JSON.stringify(data) });
  return data;
}

/**
 * 把 comments_{slug} 回填到 content_entries（幂等，靠 data.legacy_comment_id）。
 * switchSource=true 时把类型 settings.source 切到 entries，并保留 writeComments。
 */
async function migrateReviewsToEntries(
  database,
  { siteKey = null, dryRun = false, switchSource = true } = {},
) {
  const type = await database('content_types')
    .where({ key: 'product_review' })
    .orderByRaw('CASE WHEN site_key IS NULL THEN 0 ELSE 1 END')
    .first();
  if (!type) throw new ContentError(404, '找不到 product_review 内容类型');

  const channelQuery = database('site_channels').select('site_key', 'channel_slug');
  if (siteKey) channelQuery.where({ site_key: siteKey });
  const channels = await channelQuery;

  let inserted = 0;
  let skipped = 0;
  const tables = [];

  for (const row of channels) {
    const channel = row.channel_slug;
    const site = row.site_key;
    if (!(await tableExists(database, channel))) continue;
    const table = commentTableName(channel);
    tables.push(table);

    const comments = await database.raw(
      `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes,
              c.lang, c.status, c.date_created,
              u.email AS user_email, p.sku AS product_sku
         FROM "${table}" c
         LEFT JOIN comment_users u ON c.user_id = u.id
         LEFT JOIN products p ON c.product_id = p.id
        WHERE c.status IN ('published', 'pending', 'draft', 'rejected')`,
    );

    for (const comment of comments.rows || []) {
      const legacyId = String(comment.id);
      const exists = await database('content_entries')
        .where({ type_id: type.id, site_key: site, channel_slug: channel })
        .whereRaw(`data->>'legacy_comment_id' = ?`, [legacyId])
        .first();
      if (exists) {
        skipped += 1;
        continue;
      }

      const name = publicAuthorName(comment);
      const media = parseMediaLinks(comment.media_links);
      const data = {
        rating: Number(comment.rating),
        content: comment.content,
        media,
        user_name: name,
        avatar: null,
        created_at: comment.date_created,
        likes: Number(comment.likes) || 0,
        legacy_comment_id: legacyId,
      };
      const status = comment.status || 'published';
      if (dryRun) {
        inserted += 1;
        continue;
      }

      await database('content_entries').insert({
        type_id: type.id,
        site_key: site,
        channel_slug: channel,
        product_sku: comment.product_sku || null,
        locale: comment.lang || null,
        author_kind: 'user',
        author_id: comment.user_id || null,
        author_name: name,
        status,
        published_at: status === 'published' ? comment.date_created : null,
        data: JSON.stringify(data),
        schema_version: 1,
        date_created: comment.date_created || database.fn.now(),
        date_updated: comment.date_created || database.fn.now(),
      });
      inserted += 1;
    }
  }

  if (!dryRun && switchSource) {
    const settings = {
      ...asObject(type.settings),
      source: 'entries',
      writeComments: true,
    };
    await database('content_types')
      .where({ id: type.id })
      .update({ settings: JSON.stringify(settings), date_updated: database.fn.now() });
  }

  return {
    typeId: type.id,
    tables,
    inserted,
    skipped,
    dryRun,
    source: switchSource ? 'entries' : asObject(type.settings).source || 'comments',
  };
}

function secret(env) {
  return String(env.CONTENT_PREVIEW_SECRET || env.SECRET || '').trim();
}

function b64url(value) {
  return Buffer.from(value).toString('base64url');
}

function canSignPreview(env) {
  return Boolean(secret(env));
}

/** 只签 entry id / type id / site，避免把整条内容放进 URL */
function signPreviewToken(env, { entryId, typeId, siteKey }, ttlSeconds = 3600) {
  const key = secret(env);
  if (!key) throw new Error('CONTENT_PREVIEW_SECRET 未配置');
  const payload = b64url(
    JSON.stringify({
      e: entryId,
      t: typeId,
      s: siteKey,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    }),
  );
  const sig = crypto$1.createHmac('sha256', key).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyPreviewToken(env, token) {
  const key = secret(env);
  if (!key) return null;
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const expected = crypto$1.createHmac('sha256', key).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto$1.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.e || !data?.t || !data?.s) return null;
    if (Number(data.exp) < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function hashApiKey(raw) {
  return crypto$1.createHash('sha256').update(String(raw)).digest('hex');
}

function generateApiKey() {
  const body = crypto$1.randomBytes(32).toString('base64url');
  const key = `ck_live_${body}`;
  return { key, prefix: key.slice(0, 12), hash: hashApiKey(key) };
}

async function findApiKey(database, raw) {
  if (!raw) return null;
  const row = await database('content_api_keys')
    .where({ key_hash: hashApiKey(raw), enabled: true })
    .first();
  return row || null;
}

function apiKeyCan(row, { siteKey, scope, typeKey }) {
  if (!row || row.site_key !== siteKey) return false;
  const scopes = Array.isArray(row.scopes) ? row.scopes : [];
  if (scope && !scopes.includes(scope) && !scopes.includes('content:admin')) return false;
  const types = Array.isArray(row.type_keys) ? row.type_keys : [];
  if (scope === 'content:write' || scope === 'content:review') {
    // 写类 Key 必须显式选类型白名单；空数组 = 不允许写
    if (!typeKey || !types.includes(typeKey)) return false;
  }
  // products:sample / content:read：不要求类型白名单
  return true;
}

const API_KEY_SCOPES = [
  'content:read',
  'content:write',
  'content:review',
  'products:sample',
  'content:admin',
];

async function touchApiKey(database, id) {
  await database('content_api_keys').where({ id }).update({ last_used_at: database.fn.now() });
}

async function listCategories(database, siteKey, { enabledOnly = true } = {}) {
  let q = database('content_categories').where({ site_key: siteKey });
  if (enabledOnly) q = q.where({ enabled: true });
  return q.orderBy('position', 'asc').orderBy('name', 'asc');
}

async function listTags(database, siteKey, { enabledOnly = true } = {}) {
  let q = database('content_tags').where({ site_key: siteKey });
  if (enabledOnly) q = q.where({ enabled: true });
  return q.orderBy('name', 'asc');
}

async function validateTaxonomyData(database, siteKey, fields, data) {
  const errors = [];
  for (const field of fields) {
    if (field.enabled === false || !field.submit_enabled) continue;
    if (field.field_type === 'category') {
      const value = cleanString(data[field.key], 128);
      if (!value) continue;
      const row = await database('content_categories')
        .where({ site_key: siteKey, slug: value, enabled: true })
        .first();
      if (!row) errors.push(`${field.label || field.key} 分类不存在`);
    }
    if (field.field_type === 'tags') {
      const values = Array.isArray(data[field.key]) ? data[field.key] : [];
      if (!values.length) continue;
      const rows = await database('content_tags')
        .where({ site_key: siteKey, enabled: true })
        .whereIn('slug', values)
        .select('slug');
      const found = new Set(rows.map((row) => row.slug));
      const missing = values.filter((value) => !found.has(value));
      if (missing.length) errors.push(`${field.label || field.key} 标签不存在: ${missing.join(', ')}`);
    }
  }
  return errors;
}

/**
 * 评论「已购买」服务端校验。
 *
 * 前台传的是 Logto access token；先按 Saleor OIDC 插件换 Saleor JWT，
 * 换不到就尝试直接用 Logto token 读 me（只读通常可行）。
 * 任何一步失败都抛错，由调用方决定是否放行；默认类型设置不开启校验。
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
const NEGATIVE_TTL_MS = 60 * 1000;
const cache = new Map();

const ORDERS_QUERY = `
  query PurchasedProducts {
    me {
      id
      orders(first: 100) {
        edges {
          node {
            id
            status
            isPaid
            lines {
              productName
              variant {
                product {
                  slug
                }
              }
            }
          }
        }
      }
    }
  }
`;

const TOKEN_EXCHANGE_MUTATION = `
  mutation ObtainSaleorToken($pluginId: String!, $input: JSONString!) {
    externalObtainAccessTokens(pluginId: $pluginId, input: $input) {
      token
      errors {
        message
        code
      }
    }
  }
`;

class PurchaseError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = 'PurchaseError';
    this.status = status;
  }
}

function saleorUrl(env) {
  return String(env.SALEOR_API_URL || 'https://lynkvape.com/graphql/').trim();
}

async function postGraphql(env, query, variables, token) {
  const url = saleorUrl(env);
  if (!url) throw new PurchaseError('未配置 SALEOR_API_URL', 503);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new PurchaseError(`Saleor 校验失败（HTTP ${response.status}）`, 503);
    }
    if (Array.isArray(json.errors) && json.errors.length) {
      throw new PurchaseError(json.errors[0]?.message || 'Saleor 返回错误', 503);
    }
    return json.data ?? {};
  } catch (error) {
    if (error instanceof PurchaseError) throw error;
    if (error?.name === 'AbortError') throw new PurchaseError('Saleor 校验超时', 503);
    throw new PurchaseError(error.message || 'Saleor 校验失败', 503);
  } finally {
    clearTimeout(timer);
  }
}

async function obtainSaleorToken(env, accessToken, idToken) {
  const pluginId =
    String(env.SALEOR_OIDC_PLUGIN_ID || '').trim() ||
    'mirumee.authentication.openidconnect';

  const input = { token: accessToken };
  if (idToken) input.id_token = idToken;

  try {
    const data = await postGraphql(
      env,
      TOKEN_EXCHANGE_MUTATION,
      { pluginId, input: JSON.stringify(input) },
      null,
    );
    const result = data.externalObtainAccessTokens;
    if (result?.token) return result.token;
  } catch {
    // 换不到就退回 Logto token；读 me.orders 通常仍可用
  }

  return accessToken;
}

function isPurchased(data, productSku) {
  const target = String(productSku || '').trim().toLowerCase();
  if (!target) return false;
  const orders = data?.me?.orders?.edges ?? [];
  return orders.some((edge) => {
    const order = edge?.node;
    if (!order?.isPaid || order.status === 'CANCELED') return false;
    return (order.lines ?? []).some(
      (line) => String(line?.variant?.product?.slug || '').toLowerCase() === target,
    );
  });
}

async function verifyPurchased(
  env,
  { accessToken, idToken, productSku, userId },
) {
  const cacheKey = `${userId || 'anon'}:${String(productSku || '').toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.purchased) {
      throw new PurchaseError('未找到该产品的已支付订单', 403);
    }
    return true;
  }

  if (!accessToken) {
    throw new PurchaseError('需要登录后校验购买记录', 401);
  }

  const token = await obtainSaleorToken(env, accessToken, idToken);
  const data = await postGraphql(env, ORDERS_QUERY, {}, token);
  if (!data?.me) {
    throw new PurchaseError('无法校验购买记录，请确认登录状态或 SALEOR_API_URL', 503);
  }
  const purchased = isPurchased(data, productSku);

  cache.set(cacheKey, {
    purchased,
    expiresAt: Date.now() + (purchased ? CACHE_TTL_MS : NEGATIVE_TTL_MS),
  });

  if (!purchased) {
    throw new PurchaseError('未找到该产品的已支付订单', 403);
  }
  return true;
}

/**
 * Phase 4：按内容类型生成 AI 草稿。
 * 只返回校验后的 data，不直接写库；调用方必须把 status 设为 draft。
 */

class AiDraftError extends Error {
  constructor(message, status = 503, details = []) {
    super(message);
    this.name = 'AiDraftError';
    this.status = status;
    this.details = details;
  }
}

function fieldSpec(field) {
  const options = asObject(field.options);
  return {
    key: field.key,
    label: field.label,
    type: field.field_type,
    required: Boolean(field.required),
    ...(Object.keys(options).length ? { options } : {}),
  };
}

function parseJsonObject(content) {
  const text = String(content || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    // 有些模型会在 JSON 前后加解释，截取第一个 { 到最后一个 }
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

async function callAi(settings, messages) {
  if (!settings.ai_api_url) {
    throw new AiDraftError('未配置 AI 接口（系统设置 → AI）', 503);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(settings.ai_api_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.ai_api_key
          ? { Authorization: `Bearer ${settings.ai_api_key}` }
          : {}),
      },
      body: JSON.stringify({
        model: settings.ai_model || 'gpt-4o-mini',
        messages,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new AiDraftError(`AI 接口失败（HTTP ${response.status}）`, 503);
    }
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new AiDraftError('AI 返回为空', 503);
    return String(content);
  } catch (error) {
    if (error instanceof AiDraftError) throw error;
    if (error?.name === 'AbortError') throw new AiDraftError('AI 生成超时', 503);
    throw new AiDraftError(error.message || 'AI 生成失败', 503);
  } finally {
    clearTimeout(timer);
  }
}

async function generateContentDraft(
  database,
  { type, fields, product, locale = 'en', prompt = '' },
) {
  const allFields = fields.filter(
    (field) => field.enabled !== false && field.submit_enabled && !field.is_system,
  );
  const usable = allFields.filter((field) => field.ai_enabled === true);
  if (!usable.length) {
    throw new AiDraftError('该类型没有标记为「允许 AI 生成」的字段', 400);
  }

  const settings = await getAppSettings(database);
  const language = langName(String(locale || 'en').split('-')[0]);
  const productLine = product
    ? `产品：${product.name || product.sku}（SKU: ${product.sku}）`
    : '产品：通用内容（不绑定具体产品）';

  const system =
    '你是电商内容编辑。只输出一个合法 JSON 对象，不要 Markdown 代码块，不要解释。';
  const user = `生成一条「${type.name}」(${type.key}) 草稿。
${productLine}
语言：${language}（${locale}）
字段定义：
${JSON.stringify(usable.map(fieldSpec), null, 2)}
${prompt ? `额外要求：${String(prompt).slice(0, 1000)}\n` : ''}
要求：
1. 输出 JSON 对象，key 必须是字段 key
2. 必填字段必须生成
3. 文本字段贴合产品，不要编造具体价格/库存/医疗功效
4. 媒体字段没有真实 URL 时留空或省略
5. 只输出 JSON`;

  const content = await callAi(settings, [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]);

  const parsed = parseJsonObject(content);
  if (!parsed) {
    throw new AiDraftError('AI 没有返回合法 JSON', 502);
  }

  const checked = validateSubmission(allFields, parsed);
  if (!checked.ok) {
    throw new AiDraftError('AI 草稿字段校验失败', 422, checked.errors);
  }
  if (!Object.keys(checked.data).length) {
    throw new AiDraftError('AI 草稿为空', 502);
  }

  return {
    data: checked.data,
    model: settings.ai_model || 'gpt-4o-mini',
  };
}

function normalizeDomain(domain, siteKey, env = process.env) {
  const raw = cleanString(domain || env.SITE_DOMAIN || '', 255);
  if (!raw) return null;
  return raw
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

function randomFactory(seed) {
  if (!seed) return Math.random;
  let state = 2166136261;
  const text = String(seed);
  for (let i = 0; i < text.length; i += 1) {
    state ^= text.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 别名 ID：domain-channel-productSlug（仅响应用，不当主键） */
function buildProductAliasId({ domain, channel, productSku }) {
  return [domain, channel, productSku].map((part) => String(part || '').trim()).join('-');
}

function parseSkusByChannel(settings) {
  const raw = settings?.saleor_skus_by_channel;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' && raw ? raw : {};
}

/**
 * 随机抽 N 个产品（跨站点启用渠道）。
 * 数据来自 saleor-sync 缓存的渠道 SKU + products 表。
 */
async function sampleProducts(
  database,
  env,
  { siteKey, n = 5, channels: channelFilter = null, seed = null } = {},
) {
  const count = Math.min(Math.max(Number(n) || 5, 1), 50);
  const site = await getSite(database, siteKey);
  if (!site || !site.enabled) {
    throw Object.assign(new Error('站点不存在或未启用'), { status: 404 });
  }

  const siteChannels = await listSiteChannels(database, siteKey, env);
  let channels = siteChannels;
  if (Array.isArray(channelFilter) && channelFilter.length) {
    const allowed = new Set(siteChannels);
    channels = channelFilter.map((c) => cleanString(c, 128)).filter((c) => allowed.has(c));
  }
  if (!channels.length) {
    throw Object.assign(new Error('站点没有可用渠道'), { status: 404 });
  }

  const settings = await getAppSettings(database);
  const skusByChannel = parseSkusByChannel(settings);
  const domain = normalizeDomain(site.domain, siteKey, env);
  if (!domain) {
    throw Object.assign(
      new Error('站点未配置域名（sites.domain 或 SITE_DOMAIN），无法生成抽样 alias'),
      { status: 409 },
    );
  }

  const pool = [];
  const seen = new Set();
  for (const channel of channels) {
    const skus = Array.isArray(skusByChannel[channel]) ? skusByChannel[channel] : [];
    // 只使用 saleor-sync 记录的渠道 SKU；没有缓存就跳过，避免把全量产品重复塞进每个渠道
    for (const sku of skus) {
      const normalizedSku = String(sku || '').trim();
      if (!normalizedSku) continue;
      const key = `${channel}\u0000${normalizedSku}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push({ channel, sku: normalizedSku });
    }
  }

  if (!pool.length) {
    throw Object.assign(new Error('没有可抽样的产品（请先同步 Saleor）'), { status: 404 });
  }

  // 无放回抽样；seed 可复现，池不够就全取
  const picked = [];
  const remaining = [...pool];
  const random = randomFactory(seed);
  while (picked.length < count && remaining.length) {
    const idx = Math.floor(random() * remaining.length);
    picked.push(remaining.splice(idx, 1)[0]);
  }

  const skuSet = [...new Set(picked.map((item) => item.sku))];
  const productRows = await database('products').whereIn('sku', skuSet).select('*');
  const bySku = new Map(productRows.map((row) => [row.sku, row]));

  return picked
    .filter(({ sku }) => bySku.has(sku))
    .map(({ channel, sku }) => {
    const product = bySku.get(sku);
    const locale = defaultLangForChannel(channel) || 'en';
    const specs = asObject(product.specs);
    return {
      id: buildProductAliasId({ domain, channel, productSku: sku }),
      entryKey: {
        site: siteKey,
        channel,
        productSku: sku,
        locale,
      },
      domain,
      name: product?.name || sku,
      thumbnail: product?.thumbnail || null,
      description: product?.description || null,
      Specifications: specs,
      language: langName(locale),
    };
  });
}

function httpError(status, message) {
  return new ContentError(status, message);
}

function sendError(res, error, logger) {
  if (error instanceof ContentError || error?.status) {
    return res.status(error.status || 400).json({ error: error.message });
  }
  logger?.error?.(error);
  return res.status(500).json({ error: error.message || '服务器错误' });
}

function parseLocale(value) {
  return cleanString(value, 8) || null;
}

function parseSite(req, env) {
  const raw = req.query?.site ?? req.body?.site ?? '';
  return normalizeSiteKey(raw || defaultSiteKey(env));
}

async function requireSite(database, siteKey) {
  const site = await getSite(database, siteKey);
  if (!site || !site.enabled) throw httpError(404, '站点不存在或未启用');
  return site;
}

async function requireType(database, siteKey, typeKey) {
  const key = normalizeTypeKey(typeKey);
  if (!key || !/^[a-z0-9_-]{1,64}$/i.test(key)) {
    throw httpError(400, '内容类型不合法');
  }
  const type = await resolveContentType(database, { siteKey, typeKey: key });
  if (!type) throw httpError(404, '内容类型不存在');
  return type;
}

function requestOriginHost(req) {
  const fromBody = trimParam(req.body?.domain ?? req.body?.Domain, 255);
  if (fromBody) return fromBody;
  const origin = String(req.headers?.origin || req.headers?.referer || '').trim();
  if (!origin) return '';
  try {
    return new URL(origin).host;
  } catch {
    return cleanString(origin, 255);
  }
}

async function touchTypeDomain(database, type, req) {
  try {
    await rememberTypeDomain(database, type.id, requestOriginHost(req));
  } catch {
    /* ignore */
  }
}

async function loadFields(database, type) {
  const fields = await listContentFields(database, type.id);
  if (fields.length) return fields;
  if (type.key === 'product_review') {
    return REVIEW_FIELDS.map((field) => ({
      ...field,
      options: field.options ?? {},
      validation: {},
    }));
  }
  return [];
}

function typePayload(type) {
  return {
    key: type.key,
    name: type.name,
    scope: type.scope,
    renderer: type.renderer,
    settings: type.settings,
  };
}

function requestedData(req, fields) {
  if (req.body?.data && typeof req.body.data === 'object') return req.body.data;
  const source = {};
  for (const field of fields) {
    if (field.enabled === false || !field.submit_enabled || field.is_system) continue;
    if (Object.prototype.hasOwnProperty.call(req.body ?? {}, field.key)) {
      source[field.key] = req.body[field.key];
    }
  }
  // 兼容旧客户端：mediaLinks / media
  if (source.media === undefined) {
    if (req.body?.mediaLinks !== undefined) source.media = req.body.mediaLinks;
    else if (req.body?.media !== undefined) source.media = req.body.media;
  }
  return source;
}

async function optionalUser(database, env, req) {
  // 内容 API 的 Logto token 走自定义头，避免 Directus 先按自己的 Bearer 校验。
  const token =
    String(req.headers['x-logto-access-token'] || '').trim() ||
    extractBearerToken(req);
  if (!token) return null;
  try {
    const user = await resolveUserFromToken(database, env, token);
    return { user, token };
  } catch (error) {
    throw httpError(401, error.message || '登录状态无效');
  }
}

function authorFromUser(user) {
  if (!user) return null;
  const name = maskEmailForPublic(user.email) || 'u***';
  return { kind: 'user', id: user.id, name, avatar: null };
}

function logtoIdToken(req) {
  return String(req.headers['x-logto-id-token'] || '').trim() || null;
}

function enforceRateLimit(req, res, env, { siteKey, typeKey, user }) {
  const { limit, windowMs } = rateLimitConfig(env);
  const result = checkRateLimit(rateLimitKey(req, `${siteKey}:${typeKey}`, user), {
    limit,
    windowMs,
  });
  if (!result.allowed) {
    res.set('Retry-After', String(result.retryAfter));
    res.status(429).json({ error: '请求太频繁，请稍后再试', retryAfter: result.retryAfter });
    return false;
  }
  return true;
}

function pagePayload({ total, page, pageSize }) {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
  };
}

function parseListParams(query, pagination) {
  return {
    channel: trimParam(query?.channel, 128) || null,
    productSku: trimParam(query?.productSku, 255) || null,
    siteWide: query?.siteWide === '1' || query?.siteWide === 'true',
    locale: parseLocale(query?.locale),
    lang: parseLocale(query?.lang),
    page: pagination.page,
    pageSize: pagination.pageSize,
  };
}

async function reviewList(database, env, { siteKey, type, fields, params, canReadPrivate = false }) {
  const { page, pageSize } = params;
  const result = await loadReviewPage(database, {
    siteKey,
    channel: params.channel,
    productSku: params.productSku,
    lang: params.lang,
    page,
    pageSize,
    env,
  });
  const entries = mapReviewRows(result.rows).map((entry) => ({
    ...entry,
    data: readableData(fields, entry.data, { canReadPrivate }),
  }));
  await normalizeEntryMedia(database, env, entries);
  const ratingField = fields.find(
    (field) => field.key === 'rating' && field.enabled !== false,
  );
  return {
    type: typePayload(type),
    fields: readableFields(fields, { canReadPrivate }),
    entries,
    stats: {
      count: result.total,
      avg_rating: result.avgRating,
      rating_scale: Number(ratingField?.options?.max) || 10,
      rating_distribution: result.distribution,
      first_review_at: result.firstReviewAt,
    },
    ...pagePayload({ total: result.total, page, pageSize }),
  };
}

async function genericList(database, env, { siteKey, type, fields, params, canReadPrivate = false }) {
  const { page, pageSize } = params;
  const result = await listContentEntries(database, {
    type,
    fields,
    siteKey,
    channel: params.channel,
    productSku: params.productSku,
    siteWide: params.siteWide,
    locale: params.locale,
    page,
    pageSize,
    canReadPrivate,
  });
  await normalizeEntryMedia(database, env, result.entries);
  return {
    type: typePayload(type),
    fields: readableFields(fields, { canReadPrivate }),
    entries: result.entries,
    stats: result.stats,
    ...pagePayload({ total: result.total, page, pageSize }),
  };
}

async function listContentPayload(database, env, args) {
  const list = usesEntriesStore(args.type, env) ? genericList : reviewList;
  return list(database, env, args);
}

async function createdEntryResponse(database, env, { row, type, fields, canReadPrivate }) {
  const entry = mapEntryRow(row, type, fields, { canReadPrivate });
  const normalized = await normalizeEntryMedia(database, env, [entry]);
  return {
    entry: normalized[0],
    type: typePayload(type),
    fields: readableFields(fields, { canReadPrivate }),
  };
}

async function requireVerifiedPurchase(env, req, { accessToken, user, productSku }) {
  try {
    await verifyPurchased(env, {
      accessToken,
      idToken: logtoIdToken(req),
      productSku,
      userId: user.id,
    });
  } catch (error) {
    if (error instanceof PurchaseError) {
      throw httpError(error.status || 403, error.message);
    }
    throw error;
  }
}

async function maybeRequireVerifiedPurchase(env, req, settings, { accessToken, user, productSku }) {
  if (!typeRequiresVerifiedPurchase(settings)) return;
  if (!user) throw httpError(401, '请先登录');
  if (!productSku) throw httpError(400, 'productSku 必填');
  await requireVerifiedPurchase(env, req, { accessToken, user, productSku });
}

async function assertOnePerUser(database, { type, siteKey, userId, message }) {
  const count = await countUserEntries(database, {
    typeId: type.id,
    siteKey,
    authorId: userId,
  });
  if (count > 0) throw httpError(409, message);
}

function registerContentRoutes(router, { database, env, logger, services, getSchema }) {
  // 手工触发建表/默认数据（需要 Directus 管理员 Token；正常启动会自动执行）
  router.post('/content/admin/bootstrap', async (req, res) => {
    if (!req.accountability?.admin) {
      return res.status(403).json({ error: '需要 Directus 管理员权限' });
    }
    try {
      const result = await bootstrapContentEngine(database, env, logger);
      return res.json({ ok: true, ...result });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // Phase 6c：评论表 → content_entries 回填（管理员）
  router.post('/content/admin/migrate-reviews', async (req, res) => {
    if (!req.accountability?.admin) {
      return res.status(403).json({ error: '需要 Directus 管理员权限' });
    }
    try {
      const siteKey = trimParam(req.body?.site || req.body?.siteKey || req.query?.site, 64) || null;
      const dryRun = req.body?.dryRun === true || req.body?.dryRun === '1';
      const switchSource = req.body?.switchSource !== false && req.body?.switchSource !== '0';
      const result = await migrateReviewsToEntries(database, { siteKey, dryRun, switchSource });
      return res.json({ ok: true, ...result });
    } catch (error) {
      if (error instanceof ContentError) {
        return res.status(error.status || 400).json({ error: error.message });
      }
      return sendError(res, error, logger);
    }
  });

  // AI 生成草稿（管理员；只写 draft，不发布）
  router.post('/content/admin/ai-draft', async (req, res) => {
    if (!req.accountability?.admin) {
      return res.status(403).json({ error: '需要 Directus 管理员权限' });
    }
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const typeKey = trimParam(req.body?.typeKey, 64);
      const type = await requireType(database, siteKey, typeKey);
      const fields = await loadFields(database, type);
      const productSku = trimParam(req.body?.productSku, 255) || null;
      const channel = trimParam(req.body?.channel, 128) || null;
      const locale = parseLocale(req.body?.locale) || 'en';
      const prompt = cleanString(req.body?.prompt, 1000);

      let product = null;
      if (productSku) {
        product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });
      }

      const generated = await generateContentDraft(database, {
        type,
        fields,
        product,
        locale,
        prompt,
      });

      const author = { id: null, name: 'AI 草稿', avatar: null };
      const row = await createContentEntry(database, {
        type,
        siteKey,
        channel,
        productSku,
        locale,
        status: 'draft',
        data: generated.data,
        author,
      });

      return res.status(201).json({
        entry: {
          id: row.id,
          type: type.key,
          status: row.status,
          created_at: row.date_created,
          channel: row.channel_slug,
          productSku: row.product_sku,
          locale: row.locale,
          author,
          data: generated.data,
        },
        type: typePayload(type),
        fields: readableFields(fields),
        ai: { model: generated.model },
      });
    } catch (error) {
      if (error instanceof AiDraftError) {
        return res.status(error.status || 502).json({
          error: error.message,
          ...(error.details?.length ? { details: error.details } : {}),
        });
      }
      return sendError(res, error, logger);
    }
  });

  // 分类/标签（公开只读；后台直接走 Directus items）
  router.get('/content/taxonomy', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const kind = cleanString(req.query?.kind || 'category', 16);
      if (kind === 'tag' || kind === 'tags') {
        return res.json({ kind: 'tag', items: await listTags(database, siteKey) });
      }
      const items = await listCategories(database, siteKey);
      return res.json({ kind: 'category', items });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 媒体库：文件夹 + 上传
  router.get('/content/admin/media', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      const folder = cleanString(req.query?.folder, 255) || null;
      const search = cleanString(req.query?.search, 120) || null;
      const items = await listMediaFiles(database, {
        siteKey,
        folder: folder || undefined,
        search: search || undefined,
        limit: req.query?.limit,
      });
      const folders = await listMediaFolders(database, { siteKey });
      return res.json({ items, folders });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/media', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!services?.FilesService || !getSchema) {
        return res.status(503).json({ error: 'Directus FilesService 不可用' });
      }
      const contentType = String(req.headers['content-type'] || '');
      if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
        return res.status(400).json({ error: '需要 multipart/form-data' });
      }
      const siteKey = parseSite(req, env);
      const folder = cleanString(req.query?.folder || req.headers['x-media-folder'], 255) || '/';
      const file = await readSingleImage(req);
      const storage = cleanString(env.MEDIA_STORAGE || 'local', 32);
      const filesService = new services.FilesService({
        schema: await getSchema(),
        accountability: null,
      });
      const id = await filesService.uploadOne(Readable$1.from(file.buffer), {
        filename_download: file.filename,
        type: file.mimeType,
        storage,
      });
      const fileRow = await database('directus_files').where({ id }).first();
      const url = mediaUrlForFile(env, fileRow);
      const item = await insertMediaFile(database, {
        url,
        type: 'image',
        title: file.filename,
        folder,
        siteKey,
      });
      return res.status(201).json({
        id,
        url,
        key: fileRow?.filename_disk ?? null,
        folder: item?.folder || folder,
        item,
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 文本库（仅管理员；不进公开 API）
  router.get('/content/admin/texts', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const items = await listTextAssets(database, {
        siteKey,
        folder: cleanString(req.query?.folder, 255) || undefined,
        search: cleanString(req.query?.search, 120) || undefined,
        limit: req.query?.limit,
      });
      const folders = await listTextFolders(database, { siteKey });
      return res.json({ items, folders });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/texts', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const item = await upsertTextAsset(database, {
        siteKey,
        folder: req.body?.folder,
        title: req.body?.title,
        body: req.body?.body,
        enabled: req.body?.enabled !== false,
      });
      return res.status(201).json({ item });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.patch('/content/admin/texts/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const existing = await database('content_text_assets').where({ id: req.params.id }).first();
      if (!existing) return res.status(404).json({ error: '文本不存在' });
      const item = await upsertTextAsset(database, {
        id: req.params.id,
        siteKey: existing.site_key,
        folder: req.body?.folder ?? existing.folder,
        title: req.body?.title ?? existing.title,
        body: req.body?.body ?? existing.body,
        enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : existing.enabled,
      });
      return res.json({ item });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/texts/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      await deleteTextAsset(database, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // AI 工作流（不绑站/渠：靠任务上的数据接口拉产品）
  router.get('/content/admin/ai-jobs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      return res.json({ items: await listAiJobs(database, {}) });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/ai-jobs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const item = await upsertAiJob(database, {
        name: req.body?.name,
        typeId: req.body?.typeId || req.body?.type_id,
        enabled: Boolean(req.body?.enabled),
        fieldConfig: req.body?.fieldConfig || req.body?.field_config,
        productSource: req.body?.productSource || req.body?.product_source,
        dataApiUrl: req.body?.dataApiUrl ?? req.body?.data_api_url,
        dataApiPassword: req.body?.dataApiPassword ?? req.body?.data_api_password,
        sampleCount:
          req.body?.sampleCount ??
          req.body?.sample_count ??
          req.body?.count ??
          req.body?.productSource?.count,
        scheduleCron: req.body?.scheduleCron || req.body?.schedule_cron,
        dailyLimit: req.body?.dailyLimit || req.body?.daily_limit,
      });
      return res.status(201).json({ item });
    } catch (error) {
      if (error instanceof AiJobError) {
        return res.status(error.status).json({ error: error.message, details: error.details });
      }
      return sendError(res, error, logger);
    }
  });

  router.patch('/content/admin/ai-jobs/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const existing = await getAiJob(database, req.params.id);
      if (!existing) return res.status(404).json({ error: '任务不存在' });
      const passwordRaw =
        req.body?.dataApiPassword ?? req.body?.data_api_password;
      const item = await upsertAiJob(database, {
        id: existing.id,
        name: req.body?.name ?? existing.name,
        typeId: req.body?.typeId || req.body?.type_id || existing.typeId,
        enabled:
          typeof req.body?.enabled === 'boolean' ? req.body.enabled : existing.enabled,
        fieldConfig: req.body?.fieldConfig || req.body?.field_config || existing.fieldConfig,
        productSource:
          req.body?.productSource || req.body?.product_source || existing.productSource,
        dataApiUrl:
          req.body?.dataApiUrl ??
          req.body?.data_api_url ??
          existing.dataApiUrl,
        // undefined = 不改密码；字符串（含空）= 更新
        dataApiPassword: passwordRaw === undefined ? undefined : String(passwordRaw),
        sampleCount:
          req.body?.sampleCount ??
          req.body?.sample_count ??
          req.body?.count ??
          existing.sampleCount,
        scheduleCron:
          req.body?.scheduleCron ?? req.body?.schedule_cron ?? existing.scheduleCron,
        dailyLimit:
          req.body?.dailyLimit ?? req.body?.daily_limit ?? existing.dailyLimit,
      });
      return res.json({ item });
    } catch (error) {
      if (error instanceof AiJobError) {
        return res.status(error.status).json({ error: error.message, details: error.details });
      }
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/ai-jobs/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      await deleteAiJob(database, req.params.id);
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/ai-jobs/:id/run', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const result = await runAiJob(database, env, req.params.id, {
        force: req.body?.force !== false,
      });
      return res.json(result);
    } catch (error) {
      if (error instanceof AiJobError) {
        return res.status(error.status).json({
          error: error.message,
          details: error.details,
        });
      }
      return sendError(res, error, logger);
    }
  });

  router.get('/content/admin/ai-runs', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const jobId = cleanString(req.query?.job || req.query?.jobId || '', 64) || null;
      const limit = Number(req.query?.pageSize || req.query?.limit) || 50;
      const page = Number(req.query?.page) || 1;
      return res.json(await listAiRuns(database, { jobId, limit, page }));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 定时发布 + 预览
  router.post('/content/admin/preview-link', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      if (!canSignPreview(env)) return res.status(503).json({ error: 'CONTENT_PREVIEW_SECRET 未配置' });
      const entryId = cleanString(req.body?.entryId, 64);
      const row = await database('content_entries').where({ id: entryId }).first();
      if (!row) return res.status(404).json({ error: '内容条目不存在' });
      const token = signPreviewToken(env, {
        entryId: row.id,
        typeId: row.type_id,
        siteKey: row.site_key,
      });
      const base = cleanString(
        env.CONTENT_PREVIEW_BASE_URL || env.PUBLIC_SITE_URL || '',
        500,
      ).replace(/\/$/, '');
      const path = `/preview/content?token=${encodeURIComponent(token)}`;
      return res.json({ token, url: base ? `${base}${path}` : path });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.get('/content/preview', async (req, res) => {
    try {
      const data = verifyPreviewToken(env, req.query?.token);
      if (!data) return res.status(401).json({ error: '预览链接无效或已过期' });
      const row = await database('content_entries').where({ id: data.e }).first();
      if (!row) return res.status(404).json({ error: '内容不存在' });
      if (data.s && row.site_key && data.s !== row.site_key) {
        return res.status(403).json({ error: '预览 token 与站点不匹配' });
      }
      const type = await database('content_types').where({ id: row.type_id }).first();
      if (!type) return res.status(404).json({ error: '内容类型不存在' });
      const fields = await listContentFields(database, type.id);
      const entry = mapEntryRow(row, { key: type.key }, fields);
      await normalizeEntryMedia(database, env, [entry]);
      return res.json({
        type: typePayload({
          key: type.key,
          name: type.name,
          scope: type.scope,
          renderer: type.renderer,
          settings: asObject(type.settings),
        }),
        fields: readableFields(fields),
        entries: [entry],
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 第三方 API Key（管理员管理）
  router.get('/content/admin/api-keys', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const rows = await database('content_api_keys')
        .where({ site_key: siteKey })
        .orderBy('date_created', 'desc');
      return res.json({
        items: rows.map((row) => ({
          id: row.id,
          name: row.name,
          key_prefix: row.key_prefix,
          scopes: row.scopes,
          type_keys: row.type_keys,
          enabled: row.enabled,
          last_used_at: row.last_used_at,
          date_created: row.date_created,
        })),
      });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/admin/api-keys', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const name = cleanString(req.body?.name, 255);
      if (!name) return res.status(400).json({ error: 'Key 名称必填' });
      const scopes = Array.isArray(req.body?.scopes)
        ? req.body.scopes.filter((item) => API_KEY_SCOPES.includes(item))
        : ['content:write'];
      const typeKeys = Array.isArray(req.body?.typeKeys)
        ? req.body.typeKeys.map((item) => cleanString(item, 64)).filter(Boolean)
        : [];
      const generated = generateApiKey();
      const result = await database('content_api_keys')
        .insert({
          site_key: siteKey,
          name,
          key_prefix: generated.prefix,
          key_hash: generated.hash,
          scopes: JSON.stringify(scopes),
          type_keys: JSON.stringify(typeKeys),
          created_by: req.accountability?.user || null,
        })
        .returning('*');
      return res.status(201).json({ key: generated.key, item: result[0] });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.patch('/content/admin/api-keys/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      const payload = {};
      if (typeof req.body?.enabled === 'boolean') payload.enabled = req.body.enabled;
      if (typeof req.body?.name === 'string') payload.name = cleanString(req.body.name, 255);
      if (Object.keys(payload).length) {
        await database('content_api_keys').where({ id: req.params.id }).update(payload);
      }
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.delete('/content/admin/api-keys/:id', async (req, res) => {
    if (!req.accountability?.admin) return res.status(403).json({ error: '需要 Directus 管理员权限' });
    try {
      await database('content_api_keys').where({ id: req.params.id }).del();
      return res.json({ ok: true });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 产品抽样（必须在 /content/:typeKey 之前注册）
  router.get('/content/products/sample', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const bearer = String(extractBearerToken(req) || '').trim();
      const rawApiKey = String(
        req.headers['x-api-key'] || (bearer.startsWith('ck_live_') ? bearer : ''),
      ).trim();
      // 管理员可直接调；外部必须带 products:sample 或 content:admin
      if (!req.accountability?.admin) {
        if (!rawApiKey) return res.status(401).json({ error: '需要 API Key 或管理员登录' });
        const apiKey = await findApiKey(database, rawApiKey);
        if (!apiKey) return res.status(401).json({ error: 'API Key 无效或已停用' });
        if (
          !apiKeyCan(apiKey, { siteKey, scope: 'products:sample' }) &&
          !apiKeyCan(apiKey, { siteKey, scope: 'content:admin' })
        ) {
          return res.status(403).json({ error: 'API Key 没有 products:sample 权限' });
        }
        await touchApiKey(database, apiKey.id);
      }
      const channels = cleanString(req.query?.channels, 500)
        ? cleanString(req.query.channels, 500)
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : null;
      const items = await sampleProducts(database, env, {
        siteKey,
        n: req.query?.n || req.query?.count || 5,
        channels,
        seed: req.query?.seed ? cleanString(req.query.seed, 128) : null,
      });
      return res.json({ items, count: items.length });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 内容位：产品页按顺序渲染
  router.get('/content/slots', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const scope = cleanString(req.query?.scope || 'product', 16);
      if (!['product', 'category', 'global'].includes(scope)) {
        return res.status(400).json({ error: 'scope 不合法' });
      }
      const productSku = trimParam(req.query?.productSku, 255) || null;
      const targetId = trimParam(req.query?.target || req.query?.targetId, 255) || null;
      const slots = await listContentSlots(database, { siteKey, scope, productSku, targetId });
      return res.json(slots);
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  async function readTypePayload(req, { statsOnly = false } = {}) {
    const siteKey = parseSite(req, env);
    await requireSite(database, siteKey);
    const type = await requireType(database, siteKey, req.params.typeKey);
    const fields = await loadFields(database, type);
    // 公开读：过期/无效的 Logto token 不应把整个列表打成 401；按匿名处理。
    let auth = null;
    try {
      auth = await optionalUser(database, env, req);
    } catch {
      auth = null;
    }
    const canReadPrivate = Boolean(auth?.user);
    const pagination = statsOnly
      ? { page: 1, pageSize: 1 }
      : normalizePagination(req.query);
    const params = parseListParams(req.query, pagination);
    const payload = await listContentPayload(database, env, {
      siteKey,
      type,
      fields,
      params,
      canReadPrivate,
    });
    if (statsOnly) {
      return { type: payload.type, stats: payload.stats, total: payload.total };
    }
    return payload;
  }

  // YAML 简写：GET/POST /content/neirong?key=…（须注册在 :typeKey 之前）
  router.get('/content/neirong', async (req, res) => {
    try {
      const key = normalizeTypeKey(req.query?.key || req.query?.typeKey);
      if (!key) return res.status(400).json({ error: 'key 必填' });
      req.params.typeKey = key;
      return res.json(await readTypePayload(req));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 统计（评论评分 / 内容数量）
  router.get('/content/:typeKey/stats', async (req, res) => {
    try {
      return res.json(await readTypePayload(req, { statsOnly: true }));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 读内容
  router.get('/content/:typeKey', async (req, res) => {
    try {
      return res.json(await readTypePayload(req));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 内容点赞（公开；与旧 comments/like 保持同样语义）
  router.post('/content/:typeKey/:id/like', async (req, res) => {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const type = await requireType(database, siteKey, req.params.typeKey);
      const id = trimParam(req.params.id, 64);
      if (!id) return res.status(400).json({ error: '内容 ID 必填' });
      const action = req.body?.action === 'unlike' ? 'unlike' : 'like';
      const delta = action === 'unlike' ? -1 : 1;
      const result = await database.raw(
        `UPDATE content_entries
         SET data = jsonb_set(
           data,
           '{likes}',
           to_jsonb(GREATEST(0, COALESCE((data->>'likes')::int, 0) + ?))
         )
         WHERE id = ? AND type_id = ? AND site_key = ? AND status = 'published'
         RETURNING id, (data->>'likes')::int AS likes`,
        [delta, id, type.id, siteKey],
      );
      if (!result.rows?.length) return res.status(404).json({ error: '内容不存在' });
      return res.json({ id: result.rows[0].id, likes: result.rows[0].likes });
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  // 提交内容 / 评论（含 YAML 简写 POST /content/neirong + body.key）
  async function createEntryHandler(req, res) {
    try {
      const siteKey = parseSite(req, env);
      await requireSite(database, siteKey);
      const type = await requireType(database, siteKey, req.params.typeKey);
      const fields = await loadFields(database, type);
      const settings = asObject(type.settings);

      const auth = await optionalUser(database, env, req);
      const user = auth?.user ?? null;
      const accessToken = auth?.token ?? null;

      const rawApiKey = String(req.headers['x-api-key'] || '').trim();
      const apiKey = rawApiKey ? await findApiKey(database, rawApiKey) : null;
      if (rawApiKey && !apiKey) {
        return res.status(401).json({ error: 'API Key 无效或已停用' });
      }
      if (apiKey && !apiKeyCan(apiKey, { siteKey, scope: 'content:write', typeKey: type.key })) {
        return res.status(403).json({ error: 'API Key 没有该站点/类型的写入权限' });
      }
      if (apiKey && fieldsRequireLogin(fields)) {
        return res.status(403).json({ error: '该内容类型包含登录字段，API Key 不能提交' });
      }

      const needsLogin =
        fieldsRequireLogin(fields) || settings.submitPolicy === 'logged_in';
      if (needsLogin && !user) {
        return res.status(401).json({ error: '请先登录' });
      }

      if (!enforceRateLimit(req, res, env, { siteKey, typeKey: type.key, user })) {
        return;
      }

      const channel = trimParam(req.body?.channel, 128) || null;
      const productSku = trimParam(req.body?.productSku, 255) || null;
      const locale = parseLocale(req.body?.locale ?? req.body?.lang);
      const data = requestedData(req, fields);
      const checked = validateSubmission(fields, data);
      if (!checked.ok) {
        return res.status(400).json({
          error: '提交内容不合法',
          details: checked.errors,
        });
      }
      const taxErrors = await validateTaxonomyData(database, siteKey, fields, checked.data);
      if (taxErrors.length) {
        return res.status(400).json({ error: '分类/标签不合法', details: taxErrors });
      }

      // 渠道由 Request/JSON 带入并作数据过滤；不做站点↔渠道白名单校验

      if (isReviewType(type)) {
        if (!channel) return res.status(400).json({ error: 'channel 必填' });
        if (!productSku) return res.status(400).json({ error: 'productSku 必填' });
        if (!user) return res.status(401).json({ error: '评论需要登录' });

        const product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });

        await maybeRequireVerifiedPurchase(env, req, settings, {
          accessToken,
          user,
          productSku,
        });

        if (settings.onePerUser) {
          await assertOnePerUser(database, {
            type,
            siteKey,
            userId: user.id,
            message: '你已经评论过这个产品',
          });
          if (
            reviewWritesComments(type, env) &&
            (await userHasLegacyComment(database, {
              channel,
              productId: product.id,
              userId: user.id,
            }))
          ) {
            return res.status(409).json({ error: '你已经评论过这个产品' });
          }
        }

        const cols = assertReviewColumns(reviewSubmissionToColumns(checked.data));
        const status = entryStatusFromSettings(settings, type);
        const author = authorFromUser(user);
        let entryData = {
          ...checked.data,
          account: user.email || author.name,
          user_name: author.name,
          avatar: author.avatar,
          created_at: new Date().toISOString(),
        };

        const row = await createContentEntry(database, {
          type,
          siteKey,
          channel,
          productSku,
          locale,
          status,
          data: entryData,
          author,
          publishedAt: status === 'published' ? new Date().toISOString() : null,
        });
        await touchTypeDomain(database, type, req);

        if (reviewWritesComments(type, env)) {
          const legacyId = await insertLegacyComment(database, {
            channel,
            productId: product.id,
            userId: user.id,
            cols,
            locale,
            status,
          });
          entryData = await attachLegacyCommentId(database, row.id, entryData, legacyId);
        }

        return res.status(201).json(
          await createdEntryResponse(database, env, {
            row: { ...row, data: entryData },
            type,
            fields,
            canReadPrivate: true,
          }),
        );
      }

      await maybeRequireVerifiedPurchase(env, req, settings, {
        accessToken,
        user,
        productSku,
      });

      if (settings.onePerUser && user) {
        await assertOnePerUser(database, {
          type,
          siteKey,
          userId: user.id,
          message: '你已经提交过了',
        });
      }

      const status = entryStatusFromSettings(settings, type);
      const author = user
        ? authorFromUser(user)
        : apiKey
          ? { kind: 'api', name: apiKey.name, avatar: null }
          : null;
      const row = await createContentEntry(database, {
        type,
        siteKey,
        channel,
        productSku,
        locale,
        status,
        data: checked.data,
        author,
        publishedAt: status === 'published' ? new Date().toISOString() : null,
      });
      await touchTypeDomain(database, type, req);
      if (apiKey) await touchApiKey(database, apiKey.id);

      return res.status(201).json(
        await createdEntryResponse(database, env, {
          row,
          type,
          fields,
          canReadPrivate: Boolean(user),
        }),
      );
    } catch (error) {
      return sendError(res, error, logger);
    }
  }

  router.post('/content/neirong', async (req, res) => {
    const key = normalizeTypeKey(req.body?.key);
    if (!key) return res.status(400).json({ error: 'key 必填' });
    req.params = { ...(req.params || {}), typeKey: key };
    return createEntryHandler(req, res);
  });

  // 根路径别名（YAML：POST /api/neirong）
  router.post('/neirong', async (req, res) => {
    const key = normalizeTypeKey(req.body?.key);
    if (!key) return res.status(400).json({ error: 'key 必填' });
    req.params = { ...(req.params || {}), typeKey: key };
    return createEntryHandler(req, res);
  });
  router.get('/neirong', async (req, res) => {
    try {
      const key = normalizeTypeKey(req.query?.key || req.query?.typeKey);
      if (!key) return res.status(400).json({ error: 'key 必填' });
      req.params.typeKey = key;
      return res.json(await readTypePayload(req));
    } catch (error) {
      return sendError(res, error, logger);
    }
  });

  router.post('/content/:typeKey/entries', createEntryHandler);
}

function maskCommentRowForPublic(row) {
  if (!row) return row;
  return {
    ...row,
    user_email: row.user_email ? maskEmailForPublic(row.user_email) : row.user_email,
  };
}

/** 评论排序：有图优先，再按时间倒序 */
function sortCommentRows(rows) {
  return [...rows].sort((a, b) => {
    const aHasMedia = parseMediaLinks(a.media_links).length > 0;
    const bHasMedia = parseMediaLinks(b.media_links).length > 0;
    if (aHasMedia !== bHasMedia) return bHasMedia ? 1 : -1;
    return new Date(b.date_created).getTime() - new Date(a.date_created).getTime();
  });
}

function isJapaneseLang(lang) {
  return /^ja/i.test(String(lang || ''));
}

function isJapanChannel(slug) {
  return /jp|japan/i.test(String(slug || ''));
}

/** 仅当前渠道评论（各市场独立，不再合并 eu/jp） */
async function fetchProductCommentsForChannel(database, channelSlug, productId, lang = null) {
  const table = await ensureChannelTable(database, channelSlug);
  const langCond = lang ? ' AND c.lang = ?' : '';
  const params = lang ? [productId, lang] : [productId];
  const result = await database.raw(
    `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.status, c.date_created,
            u.email AS user_email
     FROM "${table}" c
     LEFT JOIN comment_users u ON c.user_id = u.id
     WHERE c.product_id = ? AND c.status = 'published'${langCond}`,
    params,
  );
  return sortCommentRows(result.rows ?? []);
}

/** 日本渠道列表：约 90% 日语 + 10% 其它语言 */
function mixJapanComments(rows) {
  const japanese = [];
  const other = [];
  for (const row of rows) {
    if (isJapaneseLang(row.lang)) japanese.push(row);
    else other.push(row);
  }
  if (!other.length) return japanese;
  if (!japanese.length) return other;

  const mixed = [];
  let ji = 0;
  let oi = 0;
  while (ji < japanese.length || oi < other.length) {
    for (let slot = 0; slot < 9 && ji < japanese.length; slot += 1) {
      mixed.push(japanese[ji++]);
    }
    if (oi < other.length) mixed.push(other[oi++]);
  }
  return mixed;
}

function paginateComments(channelSlug, rows, page, pageSize) {
  const ordered = isJapanChannel(channelSlug) ? mixJapanComments(rows) : rows;
  const total = ordered.length;
  const offset = (page - 1) * pageSize;
  const items = ordered.slice(offset, offset + pageSize);
  return paginated(items, total, page, pageSize);
}

function paginated(items, total, page, pageSize) {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0,
  };
}

function requireAdmin(req, res) {
  if (!req.accountability?.admin) {
    res.status(403).json({ error: '需要 Directus 管理员权限' });
    return false;
  }
  return true;
}

var e1 = {
  id: 'public-api',
  handler: (router, { database, env, logger, services, getSchema }) => {
    // CORS：挂件会从任意第三方站点跨域请求，公开评论场景允许所有来源
    router.use((req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Logto-Id-Token, X-Store-Key, X-API-Key');
      res.setHeader('Access-Control-Max-Age', '86400');
      if (req.method === 'OPTIONS') return res.sendStatus(204);
      next();
    });

    // 内容引擎：/public-api/content/*
    registerContentRoutes(router, { database, env, logger, services, getSchema });

    // 可嵌入挂件脚本：任意站点 <script src=".../public-api/widget.js"> 引入
    router.get('/widget.js', (req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(WIDGET_JS);
    });

    // 提交评论（Logto Bearer Token）
    router.post('/comments', async (req, res) => {
      try {
        const token = extractBearerToken(req);
        if (!token) return res.status(401).json({ error: '缺少 Bearer Token' });

        const user = await resolveUserFromToken(database, env, token);

        const rate = checkRateLimit(
          rateLimitKey(req, 'comments:create', user),
          rateLimitConfig(env),
        );
        if (!rate.allowed) {
          res.set('Retry-After', String(rate.retryAfter));
          return res.status(429).json({ error: '请求太频繁，请稍后再试', retryAfter: rate.retryAfter });
        }

        const { channelSlug, productSku, rating, content, mediaLinks } = req.body ?? {};

        if (!channelSlug || !productSku || !rating || !content) {
          return res.status(400).json({ error: '参数不完整' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });

        const table = await ensureChannelTable(database, channelSlug);
        const links = JSON.stringify(parseMediaLinks(mediaLinks));

        const result = await database.raw(
          `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links)
           VALUES (?, ?, ?, ?, ?::jsonb)
           RETURNING id, product_id, user_id, rating, content, media_links, status, date_created`,
          [product.id, user.id, rating, content, links],
        );

        const [row] = await normalizeMediaRows(database, env, result.rows ?? []);
        return res.json(row);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    /**
     * 评论晒图上传（Logto Bearer Token）。
     * 静态前台直接在浏览器里上传，不再需要前台持有 Directus 管理员账号：
     * 身份由 Logto Token 校验，文件由扩展用服务端权限写入。
     * 返回 { id }，图片地址为 <directus>/assets/<id>
     */
    router.post('/comments/upload', async (req, res) => {
      try {
        const token = extractBearerToken(req);
        if (!token) return res.status(401).json({ error: '缺少 Bearer Token' });
        const user = await resolveUserFromToken(database, env, token);

        const rate = checkRateLimit(
          rateLimitKey(req, 'comments:upload', user),
          rateLimitConfig(env),
        );
        if (!rate.allowed) {
          res.set('Retry-After', String(rate.retryAfter));
          return res.status(429).json({ error: '上传太频繁，请稍后再试', retryAfter: rate.retryAfter });
        }

        const contentType = String(req.headers['content-type'] || '');
        if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
          return res.status(400).json({ error: '需要 multipart/form-data' });
        }

        const file = await readSingleImage(req);
        const filesService = new services.FilesService({
          schema: await getSchema(),
          accountability: null,
        });
        const storage = getUploadStorage(env);
        const id = await filesService.uploadOne(Readable$1.from(file.buffer), {
          filename_download: file.filename,
          type: file.mimeType,
          storage,
        });
        const fileRow = await database('directus_files').where({ id }).first();
        return res.json({
          id,
          url: mediaUrlForFile(env, fileRow),
          key: fileRow?.filename_disk ?? null,
          storage,
        });
      } catch (error) {
        if (error?.status) {
          return res.status(error.status).json({ error: error.message });
        }
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 我的评论（Logto Bearer Token）：替代原先需要管理员账号的 admin 列表
    router.get('/comments/mine', async (req, res) => {
      try {
        const token = extractBearerToken(req);
        if (!token) return res.status(401).json({ error: '缺少 Bearer Token' });
        const user = await resolveUserFromToken(database, env, token);

        const channelSlug = String(req.query.channelSlug || '').trim();
        if (!channelSlug) {
          return res.status(400).json({ error: 'channelSlug 必填' });
        }
        const page = Math.max(Number(req.query.page) || 1, 1);
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
        const offset = (page - 1) * pageSize;

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const table = await ensureChannelTable(database, channelSlug);
        const countResult = await database.raw(
          `SELECT COUNT(*)::int AS count FROM "${table}" c WHERE c.user_id = ?`,
          [user.id],
        );
        const total = countResult.rows?.[0]?.count ?? 0;
        const listResult = await database.raw(
          `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.status, c.date_created,
                  p.sku AS product_sku, u.email AS user_email
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           WHERE c.user_id = ?
           ORDER BY c.date_created DESC
           LIMIT ? OFFSET ?`,
          [user.id, pageSize, offset],
        );
        const items = await normalizeMediaRows(database, env, listResult.rows ?? []);
        return res.json(paginated(items, total, page, pageSize));
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    /**
     * 商城代发评论（Woo / 自建站）
     * Header: X-Store-Key: <COMMENT_STORE_KEY>
     * 自动 upsert 产品与评论用户，rating 支持 1–5（转 10 分制）或 1–10
     */
    router.post('/comments/store', async (req, res) => {
      try {
        const expected = String(env.COMMENT_STORE_KEY || '').trim();
        if (!expected) {
          return res.status(503).json({ error: '未配置 COMMENT_STORE_KEY' });
        }
        const got = String(
          req.headers['x-store-key'] || req.headers['x-comment-store-key'] || '',
        ).trim();
        if (!got || got !== expected) {
          return res.status(401).json({ error: '无效的 Store Key' });
        }

        const {
          channelSlug,
          productSku,
          rating,
          content,
          mediaLinks,
          email,
          lang,
        } = req.body ?? {};

        if (!channelSlug || !productSku || !rating || !content || !email) {
          return res.status(400).json({ error: '参数不完整' });
        }

        const safeEmail = String(email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
          return res.status(400).json({ error: '邮箱无效' });
        }

        let score = Number(rating);
        if (!Number.isFinite(score)) {
          return res.status(400).json({ error: '评分无效' });
        }
        // 5 星制 → 10 分制
        if (score >= 1 && score <= 5 && Number.isInteger(score)) {
          score = score * 2;
        }
        score = Math.min(10, Math.max(1, Math.round(score)));

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        let product = await database('products').where({ sku: String(productSku) }).first();
        if (!product) {
          const inserted = await database('products')
            .insert({ sku: String(productSku) })
            .returning('*');
          product = inserted[0];
        }

        let user = await database('comment_users').where({ email: safeEmail }).first();
        if (!user) {
          const inserted = await database('comment_users')
            .insert({ email: safeEmail, is_ai_user: false })
            .returning('*');
          user = inserted[0];
        }

        await createCommentTable(database, channelSlug);
        const table = await ensureChannelTable(database, channelSlug);
        const links = JSON.stringify(parseMediaLinks(mediaLinks));
        const langVal = lang ? String(lang).trim().slice(0, 8) : null;

        const result = await database.raw(
          `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links, lang)
           VALUES (?, ?, ?, ?, ?::jsonb, ?)
           RETURNING id, product_id, user_id, rating, content, media_links, lang, date_created`,
          [product.id, user.id, score, String(content).trim(), links, langVal],
        );

        const [row] = await normalizeMediaRows(database, env, result.rows ?? []);
        return res.status(201).json(row);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 查询评论（公开）
    router.get('/comments', async (req, res) => {
      try {
        const channelSlug = req.query.channelSlug;
        const productSku = req.query.productSku;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
        const sortBy = ['date_created', 'rating'].includes(req.query.sortBy)
          ? req.query.sortBy
          : 'date_created';
        const sortOrder = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';
        const lang = req.query.lang ? String(req.query.lang).trim() : null;
        const offset = (page - 1) * pageSize;

        if (!channelSlug || !productSku) {
          return res.status(400).json({ error: 'channelSlug 与 productSku 必填' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const product = await database('products').where({ sku: productSku }).first();
        if (!product) return res.status(404).json({ error: '产品不存在' });

        const allRows = await fetchProductCommentsForChannel(database, channelSlug, product.id, lang);
        const pageResult = paginateComments(channelSlug, allRows, page, pageSize);
        pageResult.items = await normalizeMediaRows(
          database,
          env,
          pageResult.items.map(maskCommentRowForPublic),
        );
        return res.json(pageResult);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 批量评分统计
    router.post('/comments/stats', async (req, res) => {
      try {
        const { channelSlug, skus, lang } = req.body ?? {};
        if (!channelSlug || !Array.isArray(skus)) {
          return res.status(400).json({ error: 'channelSlug 与 skus 必填' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const products = await database('products').whereIn('sku', skus).select('id', 'sku');
        const langValue = lang ? String(lang).trim() : null;

        const stats = await Promise.all(
          products.map(async (product) => {
            const rows = await fetchProductCommentsForChannel(
              database,
              channelSlug,
              product.id,
              langValue,
            );
            if (!rows.length) {
              return { sku: product.sku, avgRating: 0, count: 0 };
            }
            const sum = rows.reduce((acc, row) => acc + Number(row.rating), 0);
            return {
              sku: product.sku,
              avgRating: sum / rows.length,
              count: rows.length,
            };
          }),
        );

        // 保持请求顺序
        const productMap = new Map(stats.map((s) => [s.sku, s]));
        return res.json(skus.map((sku) => productMap.get(sku) ?? { sku, avgRating: 0, count: 0 }));
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 批量 AI 摘要
    router.post('/comments/ai-summaries', async (req, res) => {
      try {
        const { skus, lang } = req.body ?? {};
        if (!Array.isArray(skus)) {
          return res.status(400).json({ error: 'skus 必填' });
        }
        const langCode = lang ? String(lang).trim() : null;

        const products = await database('products').whereIn('sku', skus).select('id', 'sku');
        const summaries = await database('ai_summaries')
          .whereIn('product_id', products.map((p) => p.id))
          .select('product_id', 'avg_score', 'summaries');

        const summaryMap = new Map(summaries.map((s) => [s.product_id, s]));
        const result = skus.map((sku) => {
          const product = products.find((p) => p.sku === sku);
          if (!product) return { sku, avgScore: 0, summaries: [] };
          const row = summaryMap.get(product.id);
          const list = langCode
            ? resolveSummariesByLang(row?.summaries, langCode)
            : parseMediaLinks(row?.summaries);
          return {
            sku,
            avgScore: row?.avg_score ?? 0,
            summaries: list,
          };
        });

        return res.json(result);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 点赞 / 取消点赞（公开；防重复由前端 localStorage 控制，后端只维护计数）
    router.post('/comments/like', async (req, res) => {
      try {
        const { channelSlug, commentId, action } = req.body ?? {};
        if (!channelSlug || !commentId) {
          return res.status(400).json({ error: 'channelSlug 与 commentId 必填' });
        }

        const channel = await database('channels').where({ slug: channelSlug }).first();
        if (!channel) return res.status(404).json({ error: '渠道不存在' });

        const table = await ensureChannelTable(database, channelSlug);
        const delta = action === 'unlike' ? -1 : 1;
        const result = await database.raw(
          `UPDATE "${table}" SET likes = GREATEST(0, likes + ?)
           WHERE id = ? AND status = 'published' RETURNING id, likes`,
          [delta, commentId],
        );
        if (!result.rows?.length) return res.status(404).json({ error: '评论不存在' });

        return res.json({ id: result.rows[0].id, likes: result.rows[0].likes });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 管理员评论 CRUD（需 Directus 管理员 Token）
    router.get('/admin/:slug/comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug } = req.params;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
        const offset = (page - 1) * pageSize;
        const productSku = String(req.query.productSku || '').trim();
        const userEmail = String(req.query.userEmail || '').trim();
        const statusFilter = String(req.query.status || '').trim();
        const table = await ensureChannelTable(database, slug);

        const conditions = [];
        const params = [];
        if (['published', 'pending', 'rejected'].includes(statusFilter)) {
          conditions.push('c.status = ?');
          params.push(statusFilter);
        }
        if (productSku) {
          conditions.push('p.sku ILIKE ?');
          params.push(`%${productSku}%`);
        }
        if (userEmail) {
          conditions.push('u.email ILIKE ?');
          params.push(`%${userEmail}%`);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const countResult = await database.raw(
          `SELECT COUNT(*)::int AS count
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           ${where}`,
          params,
        );
        const total = countResult.rows?.[0]?.count ?? 0;

        const listResult = await database.raw(
          `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.status, c.date_created,
                  p.sku AS product_sku, u.email AS user_email
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           ${where}
           ORDER BY c.date_created DESC
           LIMIT ? OFFSET ?`,
          [...params, pageSize, offset],
        );

        const items = await normalizeMediaRows(database, env, listResult.rows ?? []);
        return res.json(paginated(items, total, page, pageSize));
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.post('/admin/:slug/comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug } = req.params;
        const { productId, userId, rating, content, mediaLinks } = req.body ?? {};
        if (!productId || !userId || !rating || !content) {
          return res.status(400).json({ error: '参数不完整' });
        }

        const table = await ensureChannelTable(database, slug);
        const links = JSON.stringify(parseMediaLinks(mediaLinks));
        const result = await database.raw(
          `INSERT INTO "${table}" (product_id, user_id, rating, content, media_links)
           VALUES (?, ?, ?, ?, ?::jsonb)
           RETURNING id, product_id, user_id, rating, content, media_links, status, date_created`,
          [productId, userId, rating, content, links],
        );
        const [row] = await normalizeMediaRows(database, env, result.rows ?? []);
        return res.status(201).json(row);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.patch('/admin/:slug/comments/:id', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug, id } = req.params;
        const table = await ensureChannelTable(database, slug);
        const existing = await database.raw(
          `SELECT * FROM "${table}" WHERE id = ?`,
          [id],
        );
        const row = existing.rows?.[0];
        if (!row) return res.status(404).json({ error: '评论不存在' });

        const rating = req.body?.rating ?? row.rating;
        const content = req.body?.content ?? row.content;
        const links = JSON.stringify(
          parseMediaLinks(req.body?.mediaLinks ?? row.media_links),
        );
        const requestedStatus = String(req.body?.status || '').trim();
        const status = ['published', 'pending', 'rejected'].includes(requestedStatus)
          ? requestedStatus
          : row.status || 'published';

        const result = await database.raw(
          `UPDATE "${table}" SET rating = ?, content = ?, media_links = ?::jsonb, status = ?
           WHERE id = ? RETURNING id, product_id, user_id, rating, content, media_links, status, date_created`,
          [rating, content, links, status, id],
        );
        const [savedRow] = await normalizeMediaRows(database, env, result.rows ?? []);
        return res.json(savedRow);
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.delete('/admin/:slug/comments/:id', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug, id } = req.params;
        const table = await ensureChannelTable(database, slug);
        const result = await database.raw(
          `DELETE FROM "${table}" WHERE id = ? RETURNING id`,
          [id],
        );
        if (!result.rows?.length) return res.status(404).json({ error: '评论不存在' });
        return res.json({ success: true });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    router.post('/admin/:slug/comments/batch-delete', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const { slug } = req.params;
        const ids = req.body?.ids;
        if (!Array.isArray(ids) || !ids.length) {
          return res.status(400).json({ error: 'ids 必填' });
        }

        const table = await ensureChannelTable(database, slug);
        const placeholders = ids.map(() => '?').join(',');
        const result = await database.raw(
          `DELETE FROM "${table}" WHERE id IN (${placeholders}) RETURNING id`,
          ids,
        );
        return res.json({ deleted: result.rows?.length ?? 0 });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 从 Saleor（lynkvape.com）同步商品 slug → products + AI Comment Skus
    router.post('/admin/sync-saleor-products', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const channels = Array.isArray(req.body?.channels)
          ? req.body.channels.map((c) => String(c).trim()).filter(Boolean)
          : undefined;
        const result = await syncSaleorProducts(database, env, logger, {
          channels,
          force: true,
        });
        if (!result.ok) {
          return res.status(502).json(result);
        }
        return res.json(result);
      } catch (error) {
        logger?.error?.(error, 'Saleor 商品同步失败');
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 立即生成一次 AI 评论（管理员手动触发，不必等每天 00:10 的定时任务）
    router.post('/admin/run-ai-comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const result = await runDailyAiComments(database, logger);
        return res.json(result);
      } catch (error) {
        logger?.error?.(error, 'AI 评论手动任务失败');
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 将各 SKU 评论数调整到 2～25 的稳定随机目标（解决全部一样的问题）
    router.post('/admin/rebalance-ai-comments', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const result = await rebalanceAiCommentCounts(database, logger, process.env);
        if (!result.ok) {
          return res.status(400).json(result);
        }
        return res.json(result);
      } catch (error) {
        logger?.error?.(error, '评论数 rebalance 失败');
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });

    // 批量新增产品：支持数组或「换行/逗号分隔」字符串，自动去重、跳过已存在
    router.post('/admin/products/bulk', async (req, res) => {
      if (!requireAdmin(req, res)) return;
      try {
        const raw = req.body?.skus;
        const list = Array.isArray(raw)
          ? raw
          : String(raw ?? '').split(/[\n,]/);
        const skus = list.map((s) => String(s).trim()).filter(Boolean);
        if (!skus.length) return res.status(400).json({ error: 'skus 必填' });

        const placeholders = skus.map(() => '(?)').join(',');
        const result = await database.raw(
          `INSERT INTO products (sku) VALUES ${placeholders}
           ON CONFLICT (sku) DO NOTHING RETURNING sku`,
          skus,
        );
        const createdSkus = (result.rows ?? []).map((r) => r.sku);
        return res.json({
          total: skus.length,
          created: createdSkus.length,
          skipped: skus.length - createdSkus.length,
          createdSkus,
        });
      } catch (error) {
        logger?.error?.(error);
        return res.status(500).json({ error: error.message || '服务器错误' });
      }
    });
  },
};

const hooks = [{name:'comment-hooks',config:e0}];const endpoints = [{name:'public-api',config:e1}];const operations = [];

export { endpoints, hooks, operations };
