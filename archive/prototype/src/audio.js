export class TombAudio {
  constructor(){this.ctx=null;this.enabled=true;}
  start(){if(!this.ctx){this.ctx=new AudioContext();this.master=this.ctx.createGain();this.master.gain.value=.2;this.master.connect(this.ctx.destination);for(const frequency of [55,82.41,110.3]){const osc=this.ctx.createOscillator(),gain=this.ctx.createGain();osc.type='sine';osc.frequency.value=frequency;gain.gain.value=.075;osc.connect(gain);gain.connect(this.master);osc.start();}}this.ctx.resume();}
  toggle(){this.enabled=!this.enabled;if(this.master)this.master.gain.setTargetAtTime(this.enabled?.2:0,this.ctx.currentTime,.1);return this.enabled;}
  tone(freq=350,duration=.2,type='sine',volume=.2){if(!this.ctx||!this.enabled)return;const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.65,t+duration);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(this.master);o.start();o.stop(t+duration);}
  chime(){[392,523,784].forEach((f,i)=>setTimeout(()=>this.tone(f,.6,'sine',.3),i*120));}
}
