class Capture extends AudioWorkletProcessor {
  constructor(){super();this.block=new Float32Array(512);this.i=0}
  process(inputs){
    const channel=inputs[0]?.[0]
    if(channel) for(let j=0;j<channel.length;j++){
      this.block[this.i++]=channel[j]
      if(this.i===512){
        this.port.postMessage({block:this.block,t:(currentFrame+j+1)/sampleRate},[this.block.buffer])
        this.i=0;this.block=new Float32Array(512)
      }
    }
    return true
  }
}
registerProcessor('capture',Capture)
