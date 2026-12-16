import { Component, Notice } from '@typora-community-plugin/core';
import { padMarkdown } from 'md-padding';
import { File, getMarkdown } from 'typora';
import MdPlugin from 'src/main';
import { run as zhlintRun } from 'zhlint';
import { remark } from 'remark';
import remarkPangu from './remark-pangu';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import * as autocorrect from '@huacnlee/autocorrect';
import { prettifyMarkdownContent, type MarkdownPrettierOptions, type PrettifyOptions } from "@jacobbubu/md-zh-format";
import * as prettier from "prettier";
import prettierPluginLintMd from "prettier-plugin-lint-md";
import * as prettierPluginZhfmt from "prettier-plugin-zhfmt";


export class PluginCommand extends Component {

  constructor(private plugin: MdPlugin) {
    super();
  }

  onload(): void {
    this.plugin.registerCommand({
      id: 'markdown-format',
      title: this.plugin.i18n.t.title,
      scope: 'editor',
      hotkey: 'Ctrl+Alt+L',
      callback: () => this.onCommandCallback(),
    });
  }

  private async onCommandCallback(): Promise<void> {
    const { t } = this.plugin.i18n
    const startNotice = new Notice(t.commandMessage, 0);
    startNotice.show();
    let endNotice: Notice | null = null;
    try {
      let content: string = getMarkdown();
      content = await this.formatContent(content);
      File.reloadContent(content);
      endNotice = new Notice(t.commandFinish, 0);
      endNotice.show();
    } catch (e) {
      endNotice = new Notice(String(e), 0);
      endNotice.show();
    }
    const endNoticeRef = endNotice;
    setTimeout(() => {
      startNotice.close();
      endNoticeRef?.close();
    }, this.plugin.settings.get('noticeTimeOut'));
  }

  private async formatContent(content: string): Promise<string> {
    // formatTool: 'pangu' | 'md-padding' | 'autocorrect' | 'zhlint' | 'md-zh-format' | 'lint-md' | 'zhfmt'
    const { settings } = this.plugin
    switch (settings.get('formatTool')) {
      case 'pangu':
        const file = remark().use(remarkFrontmatter).use(remarkGfm).use(remarkPangu, {
          text: settings.get('enableText'),
          inlineCode: settings.get('enableInlineCode'),
          link: settings.get('enableLink'),
          image: settings.get('enableImage'),
          imageReference: settings.get('enableImageReference'),
          definition: settings.get('enableDefinition'),
        }).processSync(content);
        return String(file);
      case 'md-padding':
        return padMarkdown(content, {
          ignoreWords: settings.get('ignoreWords'),
          ignorePatterns: settings.get('ignorePatterns'),
        });
      case 'autocorrect':
        const configStr = JSON.stringify({ textRules: convertTextRules(settings.get('textRules')) });
        autocorrect.loadConfig(configStr);
        return autocorrect.formatFor(content, 'markdown');
      case 'zhlint':
        const options = { rules: { preset: 'default' } }
        const output = zhlintRun(content, options)
        return output.result
      case 'md-zh-format':
        const prettierOptions: MarkdownPrettierOptions = {
          printWidth: settings.get('printWidth'),
          proseWrap: settings.get('proseWrap'),
          tabWidth: settings.get('tabWidth'),
          useTabs: settings.get('useTabs'),
        };
        const mdOptions: PrettifyOptions = {
          prettier: prettierOptions,
          preserveFrontmatter: settings.get('preserveFrontmatter'),
          promoteHeadings: settings.get('promoteHeadings'),
          emDash: settings.get('emDash'),
        }
        const result = await prettifyMarkdownContent(content, File.bundle.filePath, mdOptions);
        return result.prettifiedContent;
      case 'lint-md':
        return prettier.format(content, {
          parser: "markdown",
          plugins: [prettierPluginLintMd],
          zhfmtWhitelist: settings.get('zhfmtWhitelist'),
        });
      case 'zhfmt':
        return prettier.format(content, {
          parser: "markdown",
          plugins: [prettierPluginZhfmt as unknown as prettier.Plugin],
        });
      default:
        console.warn(`Unknown formatTool: ${settings.get('formatTool')}. Returning original content.`);
        return content;
    }
  }
}

/**
 * 将 textRules 数组转换为 autocorrect 所需的配置对象格式
 * @param rulesArray - 规则字符串数组，如 ["Hello世界", "Hi你好"]
 * @param ruleLevel - 规则等级，默认为 0（忽略）
 * @returns 转换后的配置对象
 */
function convertTextRules(rulesArray: string[], ruleLevel: number = 0): Record<string, number> {
  return rulesArray.reduce<Record<string, number>>((config, rule) => {
    config[rule] = ruleLevel;
    return config;
  }, {});
}