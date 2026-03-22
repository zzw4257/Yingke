import { createApp } from "./app.js";
import { readConfig } from "./config.js";

async function main() {
  const config = readConfig();
  const app = await createApp();

  try {
    await app.listen({
      host: "0.0.0.0",
      port: config.port,
    });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

void main();
