import { createApp } from './app';
const app=createApp();await app.listen({host:'0.0.0.0',port:Number(process.env.PORT??3001)});for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>void app.close());
