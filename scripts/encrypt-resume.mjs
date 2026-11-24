#!/usr/bin/env node
/**
 * Encrypts a PDF resume into a static AES-256-GCM binary file (resume.enc)
 * compatible with browser WebCrypto decryption.
 *
 * Usage:
 *   RESUME_PASSPHRASE="..." node scripts/encrypt-resume.mjs
 *   node scripts/encrypt-resume.mjs --in Resume.pdf --out resume.enc
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const MAGIC = Buffer.from("LXY1", "ascii");
const SALT_LEN = 16;
const IV_LEN = 12;
const ITERATIONS = 600000;

function parseArgs(argv) {
  const opts = { inPath: "Resume.pdf", outPath: "resume.enc", passphrase: process.env.RESUME_PASSPHRASE || "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--in" && argv[i + 1]) opts.inPath = argv[++i];
    else if (argv[i] === "--out" && argv[i + 1]) opts.outPath = argv[++i];
    else if (argv[i] === "--passphrase" && argv[i + 1]) opts.passphrase = argv[++i];
  }
  return opts;
}

async function promptPassphrase() {
  const rl = readline.createInterface({ input, output });
  try {
    return await rl.question("Enter unlock passphrase: ");
  } finally {
    rl.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const rawPassphrase = opts.passphrase || (await promptPassphrase());
  const normalized = rawPassphrase.trim().normalize("NFC");
  if (!normalized) {
    console.error("Error: passphrase cannot be empty.");
    process.exit(1);
  }

  const inFile = path.resolve(opts.inPath);
  const outFile = path.resolve(opts.outPath);
  const plaintext = fs.readFileSync(inFile);

  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = crypto.pbkdf2Sync(Buffer.from(normalized, "utf8"), salt, ITERATIONS, 32, "sha256");

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const payload = Buffer.concat([MAGIC, salt, iv, ciphertext, tag]);
  fs.writeFileSync(outFile, payload);
  console.log(`Encrypted ${inFile} -> ${outFile} (${payload.length} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
