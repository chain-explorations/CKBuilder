// Lesson 79 - Addresses provide reachability; a verified node key provides peer identity.
import { createHmac } from "node:crypto";
type Hello = { nodeId:string; address:string; transport:"tcp"|"websocket"|"quic"; nonce:string; signature:string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function payload(h:Omit<Hello,"signature">){return `${h.nodeId}|${h.address}|${h.transport}|${h.nonce}`;}
function sign(h:Omit<Hello,"signature">,secret:string){return createHmac("sha256",secret).update(payload(h)).digest("hex");}
class PeerGate { readonly nonces=new Set<string>();readonly keys:Map<string,string>;constructor(keys:Map<string,string>){this.keys=keys;} accept(h:Hello){const key=this.keys.get(h.nodeId);if(!key||this.nonces.has(`${h.nodeId}:${h.nonce}`)||sign({nodeId:h.nodeId,address:h.address,transport:h.transport,nonce:h.nonce},key)!==h.signature)return false;this.nonces.add(`${h.nodeId}:${h.nonce}`);return true;} }
const keys=new Map([["node-a","node-a-secret"],["node-b","node-b-secret"]]),gate=new PeerGate(keys);
const hello=(address:string,transport:Hello["transport"],nonce:string):Hello=>{const unsigned={nodeId:"node-a",address,transport,nonce};return{...unsigned,signature:sign(unsigned,"node-a-secret")};};
assert(gate.accept(hello("/ip4/203.0.113.2/tcp/8228","tcp","n1")),"TCP address authenticates node A");
assert(gate.accept(hello("/ip6/2001:db8::2/tcp/8228","tcp","n2")),"Second address retains node A identity");
assert(gate.accept(hello("/ip4/203.0.113.2/tcp/8228/ws","websocket","n3")),"WebSocket companion retains the same peer identity");
const forged=hello("/ip4/203.0.113.2/tcp/8228","tcp","n4");assert(!gate.accept({...forged,nodeId:"node-b"}),"An address cannot transfer node A signature to node B");
assert(!gate.accept(hello("/ip4/203.0.113.2/tcp/8228","tcp","n1")),"Handshake nonce replay is rejected");
console.log("one authenticated peer identity accepted across TCP, IPv6, and WebSocket endpoints");
