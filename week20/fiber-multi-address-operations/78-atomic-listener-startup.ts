// Lesson 78 - All configured listeners start, or partial startup is rolled back explicitly.
type Handle = { address: string; closed: boolean };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
class Binder {
  readonly active = new Map<string,Handle>(); readonly unavailable:Set<string>; constructor(unavailable: Set<string>) {this.unavailable=unavailable;}
  bind(address: string) { if(this.unavailable.has(address)||this.active.has(address)) return undefined; const h={address,closed:false};this.active.set(address,h);return h; }
  close(handle: Handle) { handle.closed=true;this.active.delete(handle.address); }
}
function startAll(addresses: string[], binder: Binder) { const opened:Handle[]=[]; for(const address of addresses){const handle=binder.bind(address);if(!handle){for(const prior of opened)binder.close(prior);return {status:"Failed",failedAddress:address,active:[]} as const;}opened.push(handle);}return {status:"Listening",active:opened.map(x=>x.address)} as const; }
const a4="/ip4/0.0.0.0/tcp/8228", a6="/ip6/::/tcp/8228";
const failedBinder=new Binder(new Set([a6])); const failed=startAll([a4,a6],failedBinder);
assert(failed.status==="Failed"&&failedBinder.active.size===0,"Failed additional bind cannot leave silent partial service");
failedBinder.unavailable.delete(a6);const retry=startAll([a4,a6],failedBinder);
assert(retry.status==="Listening"&&retry.active.length===2,"Clean retry binds every configured address");
const collision=startAll([a4],failedBinder);assert(collision.status==="Failed"&&failedBinder.active.size===2,"A second startup cannot steal or close existing listeners");
console.log(retry.active.join("\n"));
