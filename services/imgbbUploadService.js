const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/gif',
    'image/webp'
]);

function getImgBbApiKey() {
    return String(process.env.IMGBB_API_KEY || '').trim();
}

function readMultipartImage(req) {
    return new Promise((resolve, reject) => {
        const contentType = String(req.headers['content-type'] || '');
        const match = contentType.match(/^multipart\/form-data\s*;\s*boundary=(?:"([^"]+)"|([^;]+))/i);
        if (!match) {
            const error = new Error('Expected a multipart image upload.');
            error.statusCode = 400;
            reject(error);
            return;
        }

        const boundary = Buffer.from(`--${match[1] || match[2]}`);
        const chunks = [];
        let totalBytes = 0;
        let settled = false;

        const fail = (error) => {
            if (settled) return;
            settled = true;
            reject(error);
        };

        const tooLarge = () => {
            const error = new Error('Image is too large. Choose a file under 8 MB.');
            error.statusCode = 413;
            return error;
        };

        const declaredLength = Number(req.headers['content-length'] || 0);
        if (declaredLength > MAX_UPLOAD_BYTES + 64 * 1024) {
            fail(tooLarge());
            req.resume();
            return;
        }

        req.on('data', (chunk) => {
            if (settled) return;
            totalBytes += chunk.length;
            if (totalBytes > MAX_UPLOAD_BYTES + 64 * 1024) {
                fail(tooLarge());
                // Keep consuming the request so Express can return the
                // structured 413 response instead of resetting the socket.
                return;
            }
            chunks.push(Buffer.from(chunk));
        });

        req.on('error', (error) => fail(error));
        req.on('aborted', () => fail(new Error('Image upload was aborted.')));
        req.on('end', () => {
            if (settled) return;
            try {
                const body = Buffer.concat(chunks);
                const start = body.indexOf(boundary);
                if (start < 0) throw new Error('Image field was not found.');

                const headerStart = start + boundary.length + 2;
                const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), headerStart);
                if (headerEnd < 0) throw new Error('Invalid image upload.');

                const headers = body.slice(headerStart, headerEnd).toString('utf8');
                if (!/name="image"/i.test(headers)) throw new Error('Image field was not found.');

                const fileStart = headerEnd + 4;
                const fileEnd = body.indexOf(Buffer.from('\r\n' + boundary.toString()), fileStart);
                if (fileEnd < 0) throw new Error('Invalid image upload.');

                const fileBuffer = body.slice(fileStart, fileEnd);
                if (!fileBuffer.length) throw new Error('Choose an image to upload.');
                if (fileBuffer.length > MAX_UPLOAD_BYTES) throw tooLarge();

                const typeMatch = headers.match(/content-type:\s*([^\r\n]+)/i);
                const mimeType = String(typeMatch?.[1] || '').trim().toLowerCase();
                if (!ALLOWED_IMAGE_TYPES.has(mimeType)) {
                    const error = new Error('Unsupported image type. Use PNG, JPG, GIF, or WEBP.');
                    error.statusCode = 415;
                    throw error;
                }

                settled = true;
                resolve({ buffer: fileBuffer, mimeType });
            } catch (error) {
                const normalized = error.statusCode ? error : Object.assign(new Error(error.message || 'Invalid image upload.'), { statusCode: 400 });
                fail(normalized);
            }
        });
    });
}

async function uploadImageToImgBb({ buffer, mimeType }) {
    const apiKey = getImgBbApiKey();
    if (!apiKey) {
        const error = new Error('Image upload is not configured.');
        error.statusCode = 503;
        throw error;
    }

    const form = new FormData();
    form.append('image', new Blob([buffer], { type: mimeType }), 'upload');

    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        body: form
    });
    const payload = await response.json().catch(() => ({}));
    const url = payload?.data?.url;

    if (!response.ok || !url || !/^https:\/\//i.test(String(url))) {
        console.error('[imgbb] Upload failed:', response.status, payload?.error?.message || payload?.status_txt || 'Invalid response');
        const error = new Error('Image upload failed. Please try again.');
        error.statusCode = response.ok ? 502 : 502;
        throw error;
    }

    return String(url);
}

module.exports = {
    MAX_UPLOAD_BYTES,
    readMultipartImage,
    uploadImageToImgBb
};
