import fs from 'fs';
import os from 'os';

let sid = "";
let sidKey = "ttc_scid_ai";

export const _scid = () => {
    // Return cached sid if already loaded (atomicity - never changes once set)
    if (sid) return sid;

    const key = sidKey;

    try {
        const dirPath = `${os.homedir()}/.gneol/.auth/`;

        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }

        const filePath = `${dirPath}${key}`;

        if (fs.existsSync(filePath)) {
            sid = fs.readFileSync(filePath, 'utf-8').trim();
        }

        if (!sid) {
            sid = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            fs.writeFileSync(filePath, sid, 'utf-8');
        }
    } catch (error) {
        // console.log(error);
        // Fallback: generate in-memory only (won't persist but at least works)
        if (!sid) {
            sid = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        }
    }

    return sid;
}
