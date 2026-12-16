import { hashPassword } from "../src/server/auth/password";

// Usage: printf '%s' "$PASSWORD" | pnpm admin:hash   (the password is read from stdin)
const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
const password = Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
if (!password) {
  console.error("Pipe the password on stdin, e.g. op read ... | pnpm admin:hash");
  process.exit(1);
}
console.log(await hashPassword(password));
