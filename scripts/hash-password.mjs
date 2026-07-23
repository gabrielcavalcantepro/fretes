#!/usr/bin/env node
// Gera o hash SHA-256 (hex) de uma senha para usar em DASHBOARD_PASSWORD_HASH.
// Uso: node scripts/hash-password.mjs "minhaSenhaSecreta"
import { createHash } from "node:crypto";

const password = process.argv[2];

if (!password) {
  console.error('Uso: node scripts/hash-password.mjs "minhaSenhaSecreta"');
  process.exit(1);
}

const hash = createHash("sha256").update(password, "utf8").digest("hex");

console.log(hash);
