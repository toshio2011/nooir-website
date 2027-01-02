import { createHash, randomBytes } from "node:crypto";

const secret = randomBytes(32).toString("base64url");
const sha256 = createHash("sha256").update(secret).digest("hex");
process.stdout.write(`NOOIR_OWNER_LOGIN_SECRET=${secret}\nNOOIR_OWNER_LOGIN_SECRET_SHA256=${sha256}\n`);
