import esbuild, { type BuildOptions } from 'esbuild';

const isProduction = process.env.NODE_ENV === 'production';
const watch = process.argv.includes('--watch');

const options: BuildOptions = {
  entryPoints: {
    index: './src/ui/index.tsx',
  },
  outdir: process.env.ARHIV_UI_OUT_DIR || './public',

  target: ['es2019'],
  bundle: true,
  minify: isProduction,
  sourcemap: true,

  jsx: 'automatic',

  loader: {
    '.html': 'text',
  },

  define: {
    'process.env.NODE_ENV': isProduction ? '"production"' : '"development"',
  },
};

if (watch) {
  const context = await esbuild.context({
    ...options,
    plugins: [
      {
        name: 'watch-ready',
        setup(build) {
          let ready = false;
          build.onEnd((result) => {
            if (!ready && result.errors.length === 0) {
              ready = true;
              console.log('Arhiv JS watcher: first build succeeded');
            }
          });
        },
      },
    ],
  });
  await context.watch();
} else {
  await esbuild.build(options);
}
