import type { Plugin } from 'unified';
import type { Root } from 'mdast';
import { visit } from 'unist-util-visit';
import pangu from 'pangu';

// Options 的 key 必须等于 mdast 的 node.type
export type Options = {
  text?: boolean;
  inlineCode?: boolean;
  link?: boolean;
  image?: boolean;
  imageReference?: boolean;
  definition?: boolean;
};

const DEFAULTS = {
  text: true,
  inlineCode: false,
  link: true,
  image: true,
  imageReference: true,
  definition: true,
} satisfies Required<Options>;

const spacing = (value: string): string => pangu.spaceText(value);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

const remarkPangu: Plugin<[Options?], Root> = (options = {}) => {
  const settings: Required<Options> = {
    text: isBool(options.text) ? options.text : DEFAULTS.text,
    inlineCode: isBool(options.inlineCode) ? options.inlineCode : DEFAULTS.inlineCode,
    link: isBool(options.link) ? options.link : DEFAULTS.link,
    image: isBool(options.image) ? options.image : DEFAULTS.image,
    imageReference: isBool(options.imageReference) ? options.imageReference : DEFAULTS.imageReference,
    definition: isBool(options.definition) ? options.definition : DEFAULTS.definition,
  };
  const enabled = new Set<string>(
    Object.entries(settings).filter(([, v]) => v).map(([k]) => k)
  );
  console.log('[remark-pangu] enabled:', [...enabled]);

  return (tree) => {
    visit(tree, (node) => {
      switch (node.type) {
        case 'text':
        case 'inlineCode':
          if (enabled.has(node.type)) {
            node.value = spacing(node.value);
          }
          break;

        case 'link':
        case 'definition':
          if (enabled.has(node.type) && node.title) {
            node.title = spacing(node.title);
          }
          break;

        case 'image':
          if (enabled.has('image')) {
            if (node.title) node.title = spacing(node.title);
            if (node.alt) node.alt = spacing(node.alt);
          }
          break;

        case 'imageReference':
          if (enabled.has('imageReference') && node.alt) {
            node.alt = spacing(node.alt);
          }
          break;
      }
    });
  };
};

export default remarkPangu;