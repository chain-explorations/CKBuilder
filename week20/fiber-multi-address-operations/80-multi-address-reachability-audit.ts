// Lesson 80 - Compare desired, bound, advertised, and probed address evidence.
type Endpoint = { address:string; nodeId:string; configured:boolean; bound:boolean; advertiseable:boolean; advertised:boolean; reachable:boolean; observedNodeId?:string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function audit(endpoints:Endpoint[],expectedNodeId:string){const findings:string[]=[];for(const e of endpoints){if(!e.configured)continue;if(!e.bound)findings.push(`unbound:${e.address}`);if(e.advertiseable&&!e.advertised)findings.push(`unadvertised:${e.address}`);if(e.advertiseable&&!e.reachable)findings.push(`unreachable:${e.address}`);if(e.reachable&&e.observedNodeId!==expectedNodeId)findings.push(`identity-mismatch:${e.address}`);if(e.nodeId!==expectedNodeId)findings.push(`configured-identity-mismatch:${e.address}`);}return{status:findings.length?"Degraded":"Healthy",findings};}
const endpoints:Endpoint[]=[
 {address:"/ip4/0.0.0.0/tcp/8228",nodeId:"node-a",configured:true,bound:true,advertiseable:false,advertised:false,reachable:false},
 {address:"/ip4/203.0.113.2/tcp/8228",nodeId:"node-a",configured:true,bound:true,advertiseable:true,advertised:true,reachable:true,observedNodeId:"node-a"},
 {address:"/ip6/2001:db8::2/tcp/8228",nodeId:"node-a",configured:true,bound:true,advertiseable:true,advertised:true,reachable:true,observedNodeId:"node-a"}
];
assert(audit(endpoints,"node-a").status==="Healthy","Every public additional address is bound, advertised, reachable, and identity-consistent");
assert(audit(endpoints.map(e=>e.address.includes("ip6")?{...e,reachable:false}:e),"node-a").findings.some(x=>x.startsWith("unreachable:")),"Second address needs its own external probe");
assert(audit(endpoints.map(e=>e.address.includes("ip6")?{...e,observedNodeId:"node-b"}:e),"node-a").findings.some(x=>x.startsWith("identity-mismatch:")),"Reachability under the wrong node identity is degraded");
const legacy=[endpoints[0]];assert(audit(legacy,"node-a").status==="Healthy","Legacy wildcard-only listener remains backward compatible without pretending it is externally probed");
console.log(JSON.stringify(audit(endpoints,"node-a"),null,2));
