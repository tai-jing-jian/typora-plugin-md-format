import { SettingTab } from '@typora-community-plugin/core'
import MdPlugin from 'src/main'


export type MdSettings = {
  formatTool: 'pangu' | 'md-padding' | 'autocorrect' | 'zhlint' | 'md-zh-format' | 'lint-md' | 'zhfmt'
  noticeTimeOut: number
  enableText: boolean
  enableInlineCode: boolean
  enableLink: boolean
  enableImage: boolean
  enableImageReference: boolean
  enableDefinition: boolean
  ignoreWords: string[]
  ignorePatterns: string[]
  textRules: string[]
  preserveFrontmatter: boolean
  promoteHeadings: boolean
  emDash: 'normalize' | 'keep'
  printWidth: number
  proseWrap: 'always' | 'never' | 'preserve'
  tabWidth: number
  useTabs: boolean
  zhfmtWhitelist: string[]
}


export const DEFAULT_SETTINGS: MdSettings = {
  formatTool: 'pangu',
  noticeTimeOut: 2000,
  enableText: true,
  enableInlineCode: false,
  enableLink: true,
  enableImage: true,
  enableImageReference: true,
  enableDefinition: true,
  ignoreWords: [],
  ignorePatterns: [
    "<br\\s*?/?>",
    "<u>.+?</u>",
    "<span style=\".+?\">.+?</span>",
    "<table[\\s\\S]*?>[\\s\\S]*?<\\/table>",
  ],
  textRules: ["Hello世界", "Hi你好"],
  preserveFrontmatter: true,
  promoteHeadings: true,
  emDash: 'normalize',
  printWidth: 80,
  proseWrap: 'preserve',
  tabWidth: 2,
  useTabs: false,
  zhfmtWhitelist: ["B站", "3D"],
}


export class MdSettingsTab extends SettingTab {
  private isInit: boolean = false;

  constructor(private plugin: MdPlugin) {
    super()
  }

  get name() {
    return this.plugin.manifest.name
  }

  onshow() {
    if (this.isInit) {
      return;
    }

    const { plugin } = this
    const { t } = this.plugin.i18n
    const engineOption = [
      { 'text': 'https://github.com/vincentbel/remark-pangu', 'value': 'pangu' },
      { 'text': 'https://github.com/harttle/md-padding', 'value': 'md-padding' },
      { 'text': 'https://github.com/huacnlee/autocorrect', 'value': 'autocorrect' },
      { 'text': 'https://github.com/zhlint-project/zhlint', 'value': 'zhlint' },
      { 'text': 'https://github.com/jacobbubu/md-zh-format', 'value': 'md-zh-format' },
      { 'text': 'https://github.com/lint-md/prettier-plugin', 'value': 'lint-md' },
      { 'text': 'https://github.com/lxl66566/zhfmt', 'value': 'zhfmt' }
    ]

    this.addSetting(setting => {
      setting.addName(t.formatTool)
      setting.addSelect(select => {
        for (const folder of engineOption) {
          const option = document.createElement('option')
          option.value = folder.value
          option.textContent = folder.text
          select.append(option)
        }
        select.value = plugin.settings.get('formatTool')
        select.onchange = () => plugin.settings.set('formatTool', select.value)
      })
    })

    this.addSetting(setting => {
      setting.addName(t.noticeTimeOut)
      setting.addInput('number', input => {
        input.value = String(plugin.settings.get('noticeTimeOut'))
        input.onchange = () => plugin.settings.set('noticeTimeOut', Number(input.value))
      })
    })

    this.addSettingTitle(`${t.config} https://github.com/vincentbel/remark-pangu`)
    this.addSetting(setting => {
      setting.addName(`${t.enableNode} text`)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'enableText' })
    })
    this.addSetting(setting => {
      setting.addName(`${t.enableNode} inlineCode`)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'enableInlineCode' })
    })
    this.addSetting(setting => {
      setting.addName(`${t.enableNode} link`)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'enableLink' })
    })
    this.addSetting(setting => {
      setting.addName(`${t.enableNode} image`)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'enableImage' })
    })
    this.addSetting(setting => {
      setting.addName(`${t.enableNode} imageReference`)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'enableImageReference' })
    })
    this.addSetting(setting => {
      setting.addName(`${t.enableNode} definition`)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'enableDefinition' })
    })

    this.addSettingTitle(`${t.config} https://github.com/harttle/md-padding`)
    this.addSetting(setting => {
      setting.addName(t.ignoreWords);
      setting.addTextArea((input: HTMLTextAreaElement) => {
        input.rows = 4
        input.placeholder = 'word1\nword2'
        input.value = plugin.settings.get('ignoreWords').join('\n')
        input.oninput = () => plugin.settings.set('ignoreWords',
          input.value.split('\n').map(s => s.trim()).filter(s => s.length > 0));
      });
    });
    this.addSetting(setting => {
      setting.addName(t.ignorePatterns);
      setting.addTextArea((input: HTMLTextAreaElement) => {
        input.rows = 4
        input.placeholder = 'pattern1\npattern2'
        input.value = plugin.settings.get('ignorePatterns').join('\n')
        input.oninput = () => plugin.settings.set('ignorePatterns',
          input.value.split('\n').map(s => s.trim()).filter(s => s.length > 0));
      });
    });

    this.addSettingTitle(`${t.config} https://github.com/huacnlee/autocorrect`)
    this.addSetting(setting => {
      setting.addName(t.textRules);
      setting.addTextArea((input: HTMLTextAreaElement) => {
        input.rows = 4
        input.placeholder = 'word1\nword2'
        input.value = plugin.settings.get('textRules').join('\n')
        input.oninput = () => plugin.settings.set('textRules',
          input.value.split('\n').map(s => s.trim()).filter(s => s.length > 0));
      });
    });

    this.addSettingTitle(`${t.config} https://github.com/jacobbubu/md-zh-format`)
    this.addSetting(setting => {
      setting.addName(t.preserveFrontmatter)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'preserveFrontmatter' })
    })
    this.addSetting(setting => {
      setting.addName(t.promoteHeadings)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'promoteHeadings' })
    })
    this.addSetting(setting => {
      setting.addName(t.emDash)
      setting.addSelect({
        options: ['normalize', 'keep'],
        selected: this.plugin.settings.get('emDash'),
        onchange: event => this.plugin.settings.set('emDash', event.target.value),
      })
    })
    this.addSetting(setting => {
      setting.addName(t.printWidth)
      setting.addInput('number', input => {
        input.value = String(plugin.settings.get('printWidth'))
        input.onchange = () => plugin.settings.set('printWidth', Number(input.value))
      })
    })
    this.addSetting(setting => {
      setting.addName(t.proseWrap)
      setting.addSelect({
        options: ['always', 'never', 'preserve'],
        selected: this.plugin.settings.get('proseWrap'),
        onchange: event => this.plugin.settings.set('proseWrap', event.target.value),
      })
    })
    this.addSetting(setting => {
      setting.addName(t.tabWidth)
      setting.addInput('number', input => {
        input.value = String(plugin.settings.get('tabWidth'))
        input.onchange = () => plugin.settings.set('tabWidth', Number(input.value))
      })
    })
    this.addSetting(setting => {
      setting.addName(t.useTabs)
      setting.addCheckbox({ settings: plugin.settings, bindingKey: 'useTabs' })
    })

    this.addSettingTitle(`${t.config} https://github.com/lxl66566/zhfmt`)
    this.addSetting(setting => {
      setting.addName(t.zhfmtWhitelist);
      setting.addTextArea((input: HTMLTextAreaElement) => {
        input.rows = 4
        input.placeholder = 'word1\nword2'
        input.value = plugin.settings.get('zhfmtWhitelist').join('\n')
        input.oninput = () => plugin.settings.set('zhfmtWhitelist',
          input.value.split('\n').map(s => s.trim()).filter(s => s.length > 0));
      });
    });

    this.isInit = true;
  }
}