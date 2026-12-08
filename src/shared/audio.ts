/** Volume por sessão. Código puro: roda no main, no preload do jogo e nos testes. */

export const VOLUME_MAX = 100;

/** Canais entre o main e o preload das páginas de jogo. Só trafega o número do volume. */
export const AUDIO_GET = 'game-audio:get';
export const AUDIO_SET = 'game-audio:set';

/** De 0 a 100, inteiro; valor estranho vira o padrão (100). */
export function cleanVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return VOLUME_MAX;
  return Math.round(Math.min(VOLUME_MAX, Math.max(0, value)));
}

// Os objetos do navegador são alterados aqui, e este arquivo também compila sem os tipos do DOM.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Page = any;

/**
 * Roda DENTRO da página do jogo, antes dos scripts dela: baixa o som da Web Audio e dos elementos
 * de áudio e vídeo. Não lê nada da página. É enviada como texto, então não pode usar nada de fora.
 */
export function installVolume(level: number, scope: Page = globalThis): void {
  const key = Symbol.for('ccg.volume');
  // Já instalada neste documento: só muda o número.
  if (scope[key]) return void scope[key](level);
  let volume = level / 100;
  const each = (refs: Set<WeakRef<Page>>, run: (item: Page) => void) => {
    for (const ref of refs) {
      const item = ref.deref();
      if (item) run(item);
      else refs.delete(ref);
    }
  };

  // Web Audio: tudo que iria para a saída passa antes por um controle de ganho.
  const gains = new WeakMap<object, Page>();
  const outputs = new Set<WeakRef<Page>>();
  const node = scope.AudioNode?.prototype;
  if (node) {
    const connect = node.connect;
    const disconnect = node.disconnect;
    const isOutput = (target: Page) =>
      Boolean(scope.AudioDestinationNode) &&
      target instanceof scope.AudioDestinationNode &&
      // Processamento fora de tempo real não toca nada.
      !(scope.OfflineAudioContext && target.context instanceof scope.OfflineAudioContext);
    const gainFor = (destination: Page) => {
      let gain = gains.get(destination.context);
      if (!gain) {
        gain = destination.context.createGain();
        gain.gain.value = volume;
        connect.call(gain, destination);
        gains.set(destination.context, gain);
        outputs.add(new WeakRef(gain));
      }
      return gain;
    };
    node.connect = function (this: unknown, target: Page, ...rest: unknown[]) {
      if (!isOutput(target)) return connect.call(this, target, ...rest);
      connect.call(this, gainFor(target), ...rest);
      return target;
    };
    node.disconnect = function (this: unknown, ...args: Page[]) {
      if (args.length > 0 && isOutput(args[0])) args[0] = gains.get(args[0].context) ?? args[0];
      return disconnect.apply(this, args);
    };
  }

  // Áudio e vídeo: a página continua lendo o volume que ela mesma escolheu.
  const media = new Set<WeakRef<Page>>();
  const element = scope.HTMLMediaElement?.prototype;
  const native = element && Object.getOwnPropertyDescriptor(element, 'volume');
  const chosen = new WeakMap<object, number>();
  /** Elementos ligados à Web Audio já passam pelo ganho: não reduzir duas vezes. */
  const routed = new WeakSet<object>();
  const apply = (item: Page) => {
    if (!native) return;
    if (!chosen.has(item)) {
      chosen.set(item, native.get!.call(item));
      media.add(new WeakRef(item));
    }
    native.set!.call(item, chosen.get(item)! * (routed.has(item) ? 1 : volume));
  };
  if (native) {
    Object.defineProperty(element, 'volume', {
      configurable: true,
      enumerable: true,
      get() {
        return chosen.get(this) ?? native.get!.call(this);
      },
      set(value) {
        // O próprio navegador recusa valores inválidos, como antes.
        native.set!.call(this, value);
        if (!chosen.has(this)) media.add(new WeakRef(this));
        chosen.set(this, Number(value));
        apply(this);
      },
    });
    const play = element.play;
    element.play = function (this: unknown, ...args: unknown[]) {
      apply(this);
      return play.apply(this, args);
    };
    // Reprodução automática não passa por play().
    scope.document?.addEventListener(
      'play',
      (event: Page) => {
        if (event.target instanceof scope.HTMLMediaElement) apply(event.target);
      },
      true,
    );
    const context = scope.AudioContext?.prototype;
    const source = context?.createMediaElementSource;
    if (source) {
      context.createMediaElementSource = function (this: unknown, item: Page) {
        const result = source.call(this, item);
        routed.add(item);
        apply(item);
        return result;
      };
    }
  }

  Object.defineProperty(scope, key, {
    value: (next: number) => {
      volume = next / 100;
      each(outputs, (gain) => (gain.gain.value = volume));
      each(media, apply);
    },
  });
}
