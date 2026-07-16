import { Module } from "../tool.js";






export class Server {

    modules: Module[] = []
    constructor(){
        // we load server
    }

    // we just use an event system or event emitter
    handlers: Record<string, (e: any)=>Promise<void>> = {}
    serve(port: number, modules: Module[]) {

    }

    postMessage(args: any){

    }


    on(event: string,  cb: (e: any)=> void){
        this.handlers
    }
}