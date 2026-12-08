import { networkInterfaces } from "node:os";

const port = Number(process.env.NITRO_PORT || 5180);
const nets = networkInterfaces();
const lanIps = [];

for (const [name, addrs] of Object.entries(nets)) {
  for (const addr of addrs || []) {
    if (addr.family === "IPv4" && !addr.internal) {
      lanIps.push({ name, address: addr.address });
    }
  }
}

console.log("Integral Academy Local LAN Mobile Development Endpoints (private Wi-Fi only):");
if (!lanIps.length) {
  console.log("  No external Wi-Fi/Ethernet IPv4 detected. Connect PC and phone to the same Wi-Fi.");
} else {
  for (const ip of lanIps) {
    console.log(`  [${ip.name}] http://${ip.address}:${port}`);
  }
}
console.log(`  [Android Emulator] http://10.0.2.2:${port}`);
console.log(`  [iOS Simulator / Local] http://127.0.0.1:${port}`);
