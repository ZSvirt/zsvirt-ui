import { Injectable } from '@nestjs/common'

import { execCommand } from '@/utils'

@Injectable()
export class ZOpsService {
  async supportable() {
    try {
      // install.sh 安装 zops 时会生成该文件，UI 用探测结果控制依赖 zops 的共享能力。
      await execCommand('ls /usr/local/zops/cloud_integration')
      return true
    } catch (err1) {
      try {
        // 旧的判断方法，查询 centos 版本，支持 c76、c79。
        // 例子：CentOS Linux release 7.6.1810 (Core)
        const { stdout } = await execCommand('cat /etc/redhat-release')
        return /centos.+7\.[6|9]\./i.test(stdout)
      } catch (err2) {
        return false
      }
    }
  }
}
