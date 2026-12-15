import { moduleTitle, type Module } from '../citadelIdentity';
import { plates } from './modules';
import { modes, ScientificPlate } from './ScientificPlate';

export default function IllustrationGallery() {
  return <main className="illustration-gallery">
    <header><a href="/">Back to Citadel OS</a><h1>Engineering plate archive</h1><p>Development reference. Each row uses one geometry in all three rendering modes.</p></header>
    {(Object.keys(plates) as Module[]).map(page=><section key={page}><h2>{moduleTitle(page)}</h2>
      <div className="gallery-plates">{modes.map(mode=><div key={mode}><h3>{mode}</h3><ScientificPlate page={page} mode={mode}/></div>)}</div>
    </section>)}
  </main>;
}
