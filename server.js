const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { handleEduciaRequest } = require('./api/educia-chat');

const DEFAULT_PORT = Number(process.env.PORT) || 8080;
let port = DEFAULT_PORT;
const root = path.resolve(__dirname, 'public');
const MAX_API_BODY_BYTES = 12 * 1024;

async function handleEduciaApiRequest(req, res) {
    let size = 0;
    const chunks = [];
    try {
        for await (const chunk of req) {
            size += chunk.length;
            if (size > MAX_API_BODY_BYTES) {
                res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Le message dépasse la taille autorisée.' }));
                return;
            }
            chunks.push(chunk);
        }

        const result = await handleEduciaRequest({
            method: req.method,
            headers: req.headers,
            body: Buffer.concat(chunks).toString('utf8'),
        });
        res.writeHead(result.statusCode, result.headers);
        res.end(result.body);
    } catch (error) {
        console.error('EducIA API request failed:', error);
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(JSON.stringify({ error: 'Une erreur serveur est survenue.' }));
    }
}

function getCandidatePaths(requestUrl) {
    const pathname = new URL(requestUrl, 'http://localhost').pathname;
    const cleanPath = decodeURIComponent(pathname).replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');

    if (!cleanPath || pathname === '/') {
        return [path.join(root, 'index.html')];
    }

    const candidates = [path.join(root, cleanPath)];

    if (!path.extname(cleanPath)) {
        candidates.push(path.join(root, `${cleanPath}.html`));
        candidates.push(path.join(root, cleanPath, 'index.html'));
    }

    if (cleanPath === 'favicon.ico') {
        candidates.push(path.join(root, 'favicon.png'));
        candidates.push(path.join(root, 'favicon.svg'));
    }

    return candidates;
}

function contentType(file) {
    const ext = path.extname(file).toLowerCase();
    const map = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
        '.txt': 'text/plain; charset=utf-8'
    };
    return map[ext] || 'application/octet-stream';
}

const server = http.createServer((req, res) => {
    const requestPath = new URL(req.url, 'http://localhost').pathname;
    if (requestPath === '/api/educia-chat') {
        handleEduciaApiRequest(req, res);
        return;
    }

    const candidatePaths = getCandidatePaths(req.url);

    function serveNextCandidate(index) {
        if (index >= candidatePaths.length) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
        }

        const filePath = candidatePaths[index];

        fs.stat(filePath, (err, stats) => {
            if (err) {
                serveNextCandidate(index + 1);
                return;
            }

            if (stats.isDirectory()) {
                const indexFile = path.join(filePath, 'index.html');
                fs.access(indexFile, fs.constants.R_OK, (err2) => {
                    if (err2) {
                        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
                        res.end('403 Forbidden');
                    } else {
                        res.writeHead(200, { 'Content-Type': contentType(indexFile) });
                        fs.createReadStream(indexFile).pipe(res);
                    }
                });
                return;
            }

            res.writeHead(200, { 'Content-Type': contentType(filePath) });
            fs.createReadStream(filePath).pipe(res);
        });
    }

    serveNextCandidate(0);
});

function openBrowser(url) {
    let command;
    let args;

    if (process.platform === 'win32') {
        command = 'cmd.exe';
        args = ['/c', 'start', '', url];
    } else if (process.platform === 'darwin') {
        command = 'open';
        args = [url];
    } else {
        command = 'xdg-open';
        args = [url];
    }

    const child = spawn(command, args, { detached: true, stdio: 'ignore' });
    child.unref();
}

function logServerAddress() {
    const url = `http://localhost:${port}`;
    console.log(`Serving ${root}`);
    console.log(`App is available at ${url}`);
    console.log('Open this URL in your browser to view the site.');
    if (process.env.CAMEREDU_NO_BROWSER !== '1') openBrowser(url);
}

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Server error: port ${port} already in use.`);
        if (process.env.PORT || port !== DEFAULT_PORT) {
            console.error('No alternate port will be used when PORT is explicitly set.');
            process.exit(1);
        }
        port += 1;
        console.log(`Trying alternate port ${port}...`);
        setTimeout(() => server.listen(port), 100);
        return;
    }

    console.error('Server error:', err.message);
    process.exit(1);
});

server.listen(port, logServerAddress);

// Graceful shutdown on Ctrl+C
process.on('SIGINT', () => {
    console.log('\nShutting down server...');
    server.close(() => process.exit(0));
});
