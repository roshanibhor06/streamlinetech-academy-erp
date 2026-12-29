// import react from "@vitejs/plugin-react";
// import tailwindcss from "@tailwindcss/vite";
// import { defineConfig, loadEnv } from "vite";

// export default defineConfig(({ mode }) => {
//   const env = loadEnv(mode, process.cwd(), "");
//   const apiPort = env.API_PORT || "8000";
//   const otpPort = env.OTP_SERVER_PORT || "4000";

//   return {
//     plugins: [react(), tailwindcss()],
//     server: {
//       proxy: {
//         "/api/2fa": {
//           target: `http://127.0.0.1:${otpPort}`,
//           changeOrigin: true,
//         },
//         // '/api/reminders': {
//         //   target: `http://127.0.0.1:${otpPort}`,
//         //   changeOrigin: true,
//         // },
//         "/api/health": {
//           target: `http://127.0.0.1:${otpPort}`,
//           changeOrigin: true,
//         },
//         "/api": {
//           target: `http://127.0.0.1:${apiPort}`,
//           changeOrigin: true,
//         },
//       },
//     },
//   };
// });

import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiPort = env.API_PORT || "8000";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
  };
});
