import type { ExpoConfig, ConfigContext } from 'expo/config'

export default ({ config }: ConfigContext): ExpoConfig => {
  const localHttp = process.env.DANCERA_ALLOW_HTTP === '1'
  return {
    ...config,
    name: config.name || 'DANCERA',
    slug: config.slug || 'dancera',
    ...(localHttp ? {
      plugins: [...(config.plugins || []), './plugins/withLocalHttp'],
      ios: { ...config.ios, infoPlist: { ...config.ios?.infoPlist,
        NSLocalNetworkUsageDescription: 'Connect to your local DANCERA development server.',
        NSAppTransportSecurity: { NSAllowsArbitraryLoads: true },
      } },
    } : {}),
  }
}
