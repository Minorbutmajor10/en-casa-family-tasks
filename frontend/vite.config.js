import { defineConfig } from "vite";
import {
  apiHost,
  apiPort,
  webHost,
  webPort,
} from "../backend/src/config/env.js";

export default defineConfig({
  server: {
    host: webHost,
    port: webPort,
    strictPort: true,
    cors: false,
    fs: {
      strict: true,
      allow: [
        import.meta.dirname,
        import.meta.dirname + "/../node_modules",
        import.meta.dirname + "/../shared",
      ],
    },
    proxy: {
      "/api": {
        target:
          "http://" +
          (apiHost.includes(":") ? "[" + apiHost + "]" : apiHost) +
          ":" +
          apiPort,
        configure(proxy) {
          proxy.on("proxyReq", (outgoing, request) => {
            outgoing.setHeader("X-Forwarded-For", request.socket.remoteAddress);
            outgoing.removeHeader("X-Forwarded-Proto");
          });
        },
      },
    },
  },
});
