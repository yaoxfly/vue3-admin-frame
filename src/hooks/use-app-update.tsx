import { onMounted, onUnmounted } from 'vue'
import { ElButton, ElNotification, ElSpace, type NotificationHandle } from 'element-plus'
import axios from 'axios'

const CHECK_INTERVAL = 60_000

export const useAppUpdate = () => {
  if (import.meta.env.DEV) return

  let latestBuildId = __APP_BUILD_ID__
  let notification: NotificationHandle | undefined
  let timer: number
  let checking = false
  let active = true

  const checkVersion = async () => {
    if (document.hidden || checking) return

    checking = true
    const response = await axios.get<{ buildId?: unknown }>(`${import.meta.env.BASE_URL}version.json`, {
      params: { t: Date.now() },
      timeout: 10_000
    }).catch(() => undefined)
    checking = false

    const buildId = response?.data?.buildId
    if (!active || typeof buildId !== 'string' || !buildId || buildId === latestBuildId) return

    latestBuildId = buildId
    notification?.close()
    if (buildId === __APP_BUILD_ID__) return

    const nextNotification = ElNotification.info({
      title: '发现新版本',
      duration: 0,
      message: (
        <ElSpace direction="vertical" alignment="start">
          <p>请保存当前操作，刷新页面后使用新版本。</p>
          <ElButton
            type="primary"
            size="default"
            style={{ minWidth: '88px' }}
            onClick={() => window.location.reload()}
          >
            立即刷新
          </ElButton>
        </ElSpace>
      ),
      onClose: () => {
        if (notification === nextNotification) notification = undefined
      }
    })
    notification = nextNotification
  }

  onMounted(() => {
    checkVersion()
    timer = window.setInterval(checkVersion, CHECK_INTERVAL)
    document.addEventListener('visibilitychange', checkVersion)
  })

  onUnmounted(() => {
    active = false
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', checkVersion)
    notification?.close()
  })
}
