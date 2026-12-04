import { randomInt } from 'crypto';
import { Readable as Readable$1 } from 'node:stream';
import require$$0 from 'stream';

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
let cache;
const handleJWK = async (key, jwk, alg, freeze = false) => {
    cache ||= new WeakMap();
    let cached = cache.get(key);
    if (cached?.[alg]) {
        return cached[alg];
    }
    const cryptoKey = await jwkToKey({ ...jwk, alg });
    if (freeze)
        Object.freeze(key);
    if (!cached) {
        cache.set(key, { [alg]: cryptoKey });
    }
    else {
        cached[alg] = cryptoKey;
    }
    return cryptoKey;
};
const handleKeyObject = (keyObject, alg) => {
    cache ||= new WeakMap();
    let cached = cache.get(keyObject);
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
        cache.set(keyObject, { [alg]: cryptoKey });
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
    `CREATE INDEX IF NOT EXISTS "${table}_product_lang_idx" ON "${table}" (product_id, lang)`,
  );
  await database.raw(
    `CREATE INDEX IF NOT EXISTS "${table}_date_created_idx" ON "${table}" (date_created DESC)`,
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

function pickRandom$2(arr) {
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
  return pickRandom$2(candidates.length ? candidates : users);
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

function pickRandom$1(arr) {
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
    return pickRandom$1(JP_MINOR_LANGS);
  }
  if (isEuropeChannel(slug)) return pickRandom$1(EU_COMMENT_LANGS);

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
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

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

/** 拉取某 Saleor 渠道下全部商品 slug（分页） */
async function fetchSaleorProductSlugs(apiUrl, channel) {
  const slugs = [];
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
      const slug = edge?.node?.slug;
      if (slug) slugs.push(String(slug).trim());
    }

    if (!connection.pageInfo?.hasNextPage) break;
    after = connection.pageInfo.endCursor ?? null;
    if (!after) break;
  }

  return slugs;
}

async function bulkInsertProducts(database, skus) {
  if (!skus.length) return [];

  const created = [];
  const chunkSize = 100;
  for (let i = 0; i < skus.length; i += chunkSize) {
    const chunk = skus.slice(i, i + chunkSize);
    const placeholders = chunk.map(() => '(?)').join(',');
    const result = await database.raw(
      `INSERT INTO products (sku) VALUES ${placeholders}
       ON CONFLICT (sku) DO NOTHING RETURNING sku`,
      chunk,
    );
    created.push(...(result.rows ?? []).map((r) => r.sku));
  }
  return created;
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
  const perChannel = {};
  const perChannelSlugs = {};

  for (const channel of channels) {
    try {
      const list = await fetchSaleorProductSlugs(apiUrl, channel);
      perChannel[channel] = list.length;
      perChannelSlugs[channel] = list;
      for (const slug of list) slugSet.add(slug);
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

  const createdSkus = await bulkInsertProducts(database, slugs);
  const skipped = slugs.length - createdSkus.length;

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

function pickRandom(arr) {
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
      const sku = pickRandom(validSkus);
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
      ADD COLUMN IF NOT EXISTS saleor_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE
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
        'comment_prompt', 'summary_prompt', 'ai_comment_channel_slug',
        'ai_comment_enabled', 'ai_comment_daily_count', 'ai_comment_skus',
        'ai_summary_enabled', 'ai_summary_times', 'saleor_sync_enabled'
      )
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
    `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.date_created,
            u.email AS user_email
     FROM "${table}" c
     LEFT JOIN comment_users u ON c.user_id = u.id
     WHERE c.product_id = ?${langCond}`,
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

const UPLOAD_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

function httpError(status, message) {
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
        failure = httpError(400, '不支持的文件类型');
        stream.resume();
        return;
      }
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('limit', () => {
        failure = httpError(400, '文件过大（最大 5MB）');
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
      if (!found) return reject(httpError(400, '缺少 file 字段'));
      resolve(found);
    });
    req.pipe(busboy);
  });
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
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
      if (req.method === 'OPTIONS') return res.sendStatus(204);
      next();
    });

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
           RETURNING id, product_id, user_id, rating, content, media_links, date_created`,
          [product.id, user.id, rating, content, links],
        );

        return res.json(result.rows[0]);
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
        await resolveUserFromToken(database, env, token);

        const contentType = String(req.headers['content-type'] || '');
        if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
          return res.status(400).json({ error: '需要 multipart/form-data' });
        }

        const file = await readSingleImage(req);
        const filesService = new services.FilesService({
          schema: await getSchema(),
          accountability: null,
        });
        const storage =
          String(env.STORAGE_LOCATIONS || 'local').split(',')[0].trim() || 'local';
        const id = await filesService.uploadOne(Readable$1.from(file.buffer), {
          filename_download: file.filename,
          type: file.mimeType,
          storage,
        });
        return res.json({ id });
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
          `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.date_created,
                  p.sku AS product_sku, u.email AS user_email
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           WHERE c.user_id = ?
           ORDER BY c.date_created DESC
           LIMIT ? OFFSET ?`,
          [user.id, pageSize, offset],
        );
        return res.json(paginated(listResult.rows ?? [], total, page, pageSize));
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

        return res.status(201).json(result.rows[0]);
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
        pageResult.items = pageResult.items.map(maskCommentRowForPublic);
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
           WHERE id = ? RETURNING id, likes`,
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
        const table = await ensureChannelTable(database, slug);

        const conditions = [];
        const params = [];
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
          `SELECT c.id, c.product_id, c.user_id, c.rating, c.content, c.media_links, c.likes, c.lang, c.date_created,
                  p.sku AS product_sku, u.email AS user_email
           FROM "${table}" c
           LEFT JOIN products p ON c.product_id = p.id
           LEFT JOIN comment_users u ON c.user_id = u.id
           ${where}
           ORDER BY c.date_created DESC
           LIMIT ? OFFSET ?`,
          [...params, pageSize, offset],
        );

        return res.json(paginated(listResult.rows ?? [], total, page, pageSize));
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
           RETURNING id, product_id, user_id, rating, content, media_links, date_created`,
          [productId, userId, rating, content, links],
        );
        return res.status(201).json(result.rows[0]);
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

        const result = await database.raw(
          `UPDATE "${table}" SET rating = ?, content = ?, media_links = ?::jsonb
           WHERE id = ? RETURNING id, product_id, user_id, rating, content, media_links, date_created`,
          [rating, content, links, id],
        );
        return res.json(result.rows[0]);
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
