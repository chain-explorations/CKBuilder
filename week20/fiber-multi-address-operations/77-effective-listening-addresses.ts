// Lesson 77 - Backward-compatible effective listening-address configuration (Fiber PR #1642).
import { isIP } from "node:net";
type Config = { listeningAddr: string; listeningAddrs?: string[] | string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function valid(address: string) { const parts=address.split("/").filter(Boolean);if(parts.length!==4&&parts.length!==5)return false;const [family,host,transport,portText,quic]=parts;if(family==="ip4"&&isIP(host)!==4)return false;if(family==="ip6"&&isIP(host)!==6)return false;if(["dns4","dns6"].includes(family)&&!/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(host))return false;if(!["ip4","ip6","dns4","dns6"].includes(family))return false;if(transport!=="tcp"&&!(transport==="udp"&&quic==="quic-v1"))return false;const port=Number(portText);return Number.isSafeInteger(port)&&port>=1&&port<=65535; }
function effective(config: Config) {
  if(!config.listeningAddr.trim()) return { status:"Rejected",reason:"primary listening address required",addresses:[] } as const;
  const extras=Array.isArray(config.listeningAddrs)?config.listeningAddrs:typeof config.listeningAddrs==="string"?config.listeningAddrs.split(","):[];
  const addresses=[config.listeningAddr,...extras].map(x=>x.trim()).filter(Boolean); if(!addresses.length||addresses.some(x=>!valid(x))) return { status:"Rejected",reason:"invalid listening multiaddress",addresses:[] } as const;
  return { status:"Accepted",addresses:[...new Set(addresses)] } as const;
}
const legacy="/ip4/0.0.0.0/tcp/8228", ipv6="/ip6/::/tcp/8228";
assert(JSON.stringify(effective({listeningAddr:legacy}).addresses)==JSON.stringify([legacy]), "Empty additions preserve legacy behavior");
assert(JSON.stringify(effective({listeningAddr:legacy,listeningAddrs:[ipv6,legacy]}).addresses)==JSON.stringify([legacy,ipv6]), "Primary stays first and duplicates collapse");
assert(effective({listeningAddr:legacy,listeningAddrs:` ${ipv6}, /ip4/127.0.0.1/udp/8229/quic-v1 `}).addresses.length===3, "Comma-separated CLI/environment input is normalized");
assert(effective({listeningAddr:legacy,listeningAddrs:["not-a-multiaddr"]}).status==="Rejected", "One malformed addition rejects configuration instead of silently disappearing");
assert(effective({listeningAddr:""}).status==="Rejected", "Primary legacy address remains required");
assert(effective({listeningAddr:"",listeningAddrs:[ipv6]}).status==="Rejected", "Additional addresses cannot silently replace the required primary option");
assert(effective({listeningAddr:"/ip4/0.0.0.0/tcp/70000"}).status==="Rejected", "Out-of-range transport port must reject");
assert(effective({listeningAddr:"/ip4/not-an-ip/tcp/8228"}).status==="Rejected", "Malformed IPv4 component must reject");
assert(effective({listeningAddr:"/ip6/not-an-ipv6-address/tcp/8228"}).status==="Rejected", "Malformed IPv6 component must reject");
console.log(effective({listeningAddr:legacy,listeningAddrs:[ipv6]}).addresses.join("\n"));
