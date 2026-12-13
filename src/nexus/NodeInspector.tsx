import { Clip } from '../ui';
import type { Frame, Node } from './frame';

export function NodeInspector({frame,node,stream}:{frame:Frame;node?:Node;stream:boolean}) {
  if(!node) return <section className="instrument"><h2>Node inspector</h2><p>Select a component in the observatory.</p></section>;
  const links=frame.connections.filter(link=>link.from===node.id||link.to===node.id);
  const peers=links.map(link=>{
    const neighbor=frame.nodes.find(candidate=>candidate.id===(link.from===node.id?link.to:link.from));
    const status=link.signal==='offline'?'Offline endpoint':link.signal==='received'?'Event recorded':'No event recorded';
    return {key:link.id,label:neighbor?.label,kind:link.kind,status};
  });
  return <section className="instrument nexus-inspector" aria-label="Node inspector">
    <div className="instrument-label">NODE INSPECTOR / {node.role}</div>
    <h2>{node.label}</h2>
    <p>{node.description}</p>
    <dl>
      <div><dt>Identifier</dt><dd>{node.hash?<Clip value={node.hash}/>:node.id}</dd></div>
      <div><dt>Event source</dt><dd>{frame.origin==='simulation'?'Simulator':'Local Hardhat'} · {stream?'stream synced':'stream offline'}</dd></div>
      <div><dt>Current state</dt><dd>{node.state}</dd></div>
    </dl>
    <details open>
      <summary>Connected components</summary>
      {peers.length?<ul>{peers.map(peer=><li key={peer.key}>{peer.label} · {peer.kind==='concept'?'Concept guide':peer.kind==='proposal'&&peer.status==='No event recorded'?'Candidate branch':peer.status}</li>)}</ul>:<p>No displayed connections.</p>}
    </details>
    <details>
      <summary>Related transaction events ({node.events.length})</summary>
      {node.events.length?<ol>{node.events.map(event=><li key={event.seq}>#{event.seq} · {event.type}</li>)}</ol>:<p>No related events in the current view.</p>}
    </details>
  </section>;
}
