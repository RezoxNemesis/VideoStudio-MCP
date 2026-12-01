// @engine codescape
// A FILM FROM A SHORT SCRIPT (director.js). This whole film is the few lines below: who is where, what is on the table, what each person does.
// The bodies are posed by the actions (act.js), the cameras are named, the times follow from the actions. Copy it and change the words.
import { film } from './director.js';
export const { META, S } = film({
  name: 'DirectorStarter', mark: '@vikasaruntandon',
  shots: [
    { id: 'homework', set: 'desk', cast: { vikas: 'son' }, things: { page: 'paper', pen: 'pencil', chai: { is: 'tumbler', at: 'left' } },
      do: [['vikas', 'take', 'pen'], ['vikas', 'write', 'pen', 'page', 'माँ', { size: 0.05 }], ['vikas', 'put', 'pen'], ['vikas', 'look', 'lens', { dur: 1.4 }]],
      cams: [['wide', 0], ['hands', 'write'], ['wide', 'put'], ['face', 'look']], captions: [[0.4, 2.6, 'He sits down to write.'], [3.4, 6.4, 'One word: *माँ*']] },
    { id: 'bell', set: 'wall', cast: { vikas: 'son' }, do: [['vikas', 'press', 'bell', { hold: 0.5 }]], cams: [['side', 0]], captions: [[0.4, 2.6, 'Then he rings the *bell*.']] },
  ],
});
