(() => {
  'use strict';

  // Pairs share colour, silhouette and texture. Their markings are the clue to
  // their release response. Other pairs vary those features independently.
  const specimens = [
    ['rose',        'Coral',  'rose',  'coral',     0, 'plain', 'spot'],
    ['moss',        'Jade',   'moss',  'green',     0, 'plain', 'stripe'],
    ['rose-stripe', 'Pip',    'rose',  'coral',     0, 'plain', 'stripe'],
    ['lilac',       'Lilac',  'lilac', 'lilac',     0, 'plain', 'spot'],
    ['plum',        'Plum',   'plum',  'raspberry', 0, 'crest', 'stripe'],
    ['bud',         'Sprig',  'nemu',  'peach',   -16, 'buds',  'spot'],
    ['ripple',      'Ripple', 'lilac', 'lilac',     0, 'plain', 'stripe'],
    ['moss-spot',   'Miso',   'moss',  'green',     0, 'plain', 'spot'],
    ['puff',        'Puff',   'plum',  'raspberry', 0, 'crest', 'spot'],
    ['bud-stripe',  'Fig',    'nemu',  'peach',   -16, 'buds',  'stripe'],
    ['cove',        'Cove',   'rose',  'aqua',    173, 'lobes', 'spot'],
    ['reef',        'Reef',   'rose',  'aqua',    173, 'lobes', 'stripe']
  ];
  const all = Object.freeze(specimens.map(([id,name,base,color,hue,shape,pattern]) =>
    Object.freeze({id,name,base,color,hue,shape,pattern,outcome:pattern === 'spot' ? 'return' : 'stay'})
  ));
  const lookup = new Map(all.map(creature => [creature.id, creature]));
  window.NemuCreatures = Object.freeze({all, byId: id => lookup.get(id)});
})();
