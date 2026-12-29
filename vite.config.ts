import { defineConfig } from 'vite'
import{pwaBuildPlugin}from'./tools/pwa/build-plugin.ts';
import react from '@vitejs/plugin-react'
import {localGatewayPlugin} from './tools/development/vite-plugin.ts'
import {developerAccessPlugin} from './tools/development/access-plugin.ts'
import {websiteDiscoveryPlugin} from './tools/development/website-discovery-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [pwaBuildPlugin(),react(),localGatewayPlugin(),developerAccessPlugin(),websiteDiscoveryPlugin()],
  experimental: {
    renderBuiltUrl(filename,{hostType,type}) {
      if(hostType==='js'&&type==='asset'&&/^assets\/[-\w][.\w-]*\.(?:m?js|css)$/.test(filename))return {relative:true};
    },
  },
  server: {
    host:'127.0.0.1',port:5173,strictPort:true,
    watch:{ignored:['**/.local-development/**']},
    fs:{deny:['.env','.env.*','*.{crt,pem,key}','**/.git/**','**/.local-development/**','**/server/**']},
  },
})
