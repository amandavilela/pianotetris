// Piano Tetris: texts in Portuguese and English.
// `text`: keys used by data-i18n (textContent) in the HTML.
// `html`: keys used by data-i18n-html (content with <kbd>; only our own text, never the user's).
// Everything else is used by game.js.
const I18N={
  pt:{
    htmlLang:'pt-BR',
    // <meta data-i18n-meta> in the <head>: description and link previews (Open Graph)
    meta:{description:'Toque a melodia de Korobeiniki no piano e encaixe as peças: cada nota certa leva a peça ao melhor lugar. Tetris tocado no piano.',locale:'pt_BR',altLocale:'en_US'},
    notes:['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'],
    text:{
      tag:'Toque a melodia e encaixe as peças',
      speedLabel:'Velocidade',langLabel:'Idioma',
      slow:'Lenta',normal:'Normal',fast:'Rápida',insane:'Insana',
      play:'toque',next:'depois:',
      hits:'certas',misses:'erros',lines:'linhas',
      shareTitle:'Compartilhe seu resultado',shareNative:'Compartilhar…',
      hint:'Destacar notas',howTitle:'Como jogar',
      how1:'Cada peça que cai é uma nota. Toque a nota e a peça cai no melhor encaixe.',
      how2:'Nota errada: a peça racha e cai num lugar ruim.',
      how3:'Demorou e a peça encostou na pilha: conta como erro.',
      how4:'Três erros seguidos: sobe uma linha de lixo por baixo.',
      how5:'Pilha no topo: fim de jogo.',
      how6:'Enquanto a melodia toca em "Ouvir melodia", o jogo fica parado.',
      madeBy:'Desenvolvido por',
      credit:'Melodia: Korobeiniki, canção folclórica russa (domínio público), simplificada e sem ritmo.',
    },
    html:{
      keysHelp:'Duas oitavas, do Dó⁴ (dó central) ao Dó⁶. No teclado, a melodia fica toda na fileira do meio: <kbd data-code="KeyA">A</kbd>–<kbd data-code="KeyK">K</kbd> vão do Lá⁴ ao Lá⁵, e <kbd data-code="KeyL">L</kbd> <kbd data-code="Semicolon">Ç</kbd> seguem até o Dó⁶. As pretas ficam logo acima: <kbd data-code="KeyW">W</kbd> <kbd data-code="KeyR">R</kbd> <kbd data-code="KeyT">T</kbd> <kbd data-code="KeyU">U</kbd> <kbd data-code="KeyI">I</kbd> <kbd data-code="KeyO">O</kbd>. O trecho grave fica em <kbd data-code="KeyZ">Z</kbd>–<kbd data-code="KeyB">B</kbd>. <kbd>Esc</kbd> pausa.',
    },
    listen:'Ouvir melodia',stop:'Parar',pause:'Pausar',resume:'Continuar',
    prog:(i,n)=>`nota ${i} de ${n}`,done:'música completa',end:'fim',
    soundHint:'Sem som? Aumente o volume e confira se o celular não está no silencioso.',
    ov:{
      start:()=>['Piano Tetris','Toque no piano a nota marcada na peça que está caindo.','Jogar'],
      paused:()=>['Pausado','A peça espera por você.','Continuar'],
      over:(i,n)=>['Fim de jogo',`A pilha chegou ao topo na nota ${i} de ${n}.`,'Tentar de novo'],
      won:bad=>['Música completa!',bad?`Você chegou ao fim com ${bad} erro${bad>1?'s':''}.`:'Música perfeita, sem nenhum erro.','Jogar de novo'],
      listening:()=>['Ouvindo a melodia','Acompanhe as teclas acesas. O jogo volta quando a música acabar ou quando você clicar em Parar.'],
    },
    share:(all,ok,n,speed)=>all
      ?`Eu acertei todas as notas de tetris piano na velocidade ${speed}, jogue você também!`
      :`Eu acertei ${ok} de ${n} notas de tetris piano na velocidade ${speed}, jogue você também!`,
  },
  en:{
    htmlLang:'en',
    meta:{description:'Play the Korobeiniki melody on the piano and stack the pieces: every right note sends the piece to the best spot. Tetris, played on a piano.',locale:'en_US',altLocale:'pt_BR'},
    notes:['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],
    text:{
      tag:'Play the melody and stack the pieces',
      speedLabel:'Speed',langLabel:'Language',
      slow:'Slow',normal:'Normal',fast:'Fast',insane:'Insane',
      play:'play',next:'next:',
      hits:'hits',misses:'misses',lines:'lines',
      shareTitle:'Share your result',shareNative:'Share…',
      hint:'Highlight keys',howTitle:'How to play',
      how1:'Each falling piece is a note. Play the note and the piece drops into the best spot.',
      how2:'Wrong note: the piece cracks and lands in a bad spot.',
      how3:'Too slow and the piece touches the stack: it counts as a miss.',
      how4:'Three misses in a row: a garbage line rises from the bottom.',
      how5:'Stack hits the top: game over.',
      how6:'While "Play the melody" is playing, the game is on hold.',
      madeBy:'Made by',
      credit:'Melody: Korobeiniki, Russian folk song (public domain), simplified and without rhythm.',
    },
    html:{
      keysHelp:'Two octaves, from C⁴ (middle C) to C⁶. On the keyboard, the whole melody sits on the home row: <kbd data-code="KeyA">A</kbd>–<kbd data-code="KeyK">K</kbd> go from A⁴ to A⁵, and <kbd data-code="KeyL">L</kbd> <kbd data-code="Semicolon">;</kbd> continue up to C⁶. Black keys sit right above: <kbd data-code="KeyW">W</kbd> <kbd data-code="KeyR">R</kbd> <kbd data-code="KeyT">T</kbd> <kbd data-code="KeyU">U</kbd> <kbd data-code="KeyI">I</kbd> <kbd data-code="KeyO">O</kbd>. The low range is on <kbd data-code="KeyZ">Z</kbd>–<kbd data-code="KeyB">B</kbd>. <kbd>Esc</kbd> pauses.',
    },
    listen:'Play the melody',stop:'Stop',pause:'Pause',resume:'Resume',
    prog:(i,n)=>`note ${i} of ${n}`,done:'song complete',end:'end',
    soundHint:"No sound? Turn up the volume and make sure your phone isn't on silent.",
    ov:{
      start:()=>['Piano Tetris','Play the note shown on the falling piece.','Play'],
      paused:()=>['Paused','The piece is waiting for you.','Resume'],
      over:(i,n)=>['Game over',`The stack hit the top at note ${i} of ${n}.`,'Try again'],
      won:bad=>['Song complete!',bad?`You made it to the end with ${bad} miss${bad>1?'es':''}.`:'Perfect song, not a single miss.','Play again'],
      listening:()=>['Listening to the melody','Follow the lit keys. The game comes back when the song ends or when you click Stop.'],
    },
    share:(all,ok,n,speed)=>all
      ?`I nailed every note of tetris piano on ${speed} speed, come play too!`
      :`I nailed ${ok} of ${n} notes of tetris piano on ${speed} speed, come play too!`,
  },
};
