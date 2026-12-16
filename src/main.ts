import { Plugin, PluginSettings, I18n, path } from '@typora-community-plugin/core'
import { MdSettings, MdSettingsTab, DEFAULT_SETTINGS } from './settings'
import type * as Locale from './locales/lang.zh-cn.json'
import { PluginCommand } from './command';

export default class MdPlugin extends Plugin<MdSettings> {

  i18n = new I18n<typeof Locale>({
    localePath: path.join(this.manifest.dir!, 'locales'),
  })

  onload() {
    this.registerSettings(new PluginSettings<MdSettings>(this.app, this.manifest, { version: 1 }))
    this.registerSettingTab(new MdSettingsTab(this))
    this.settings.setDefault(DEFAULT_SETTINGS)
    this.addChild(new PluginCommand(this));
  }
}