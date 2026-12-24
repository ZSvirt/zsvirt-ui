function getActionAuth(intl: any) {
  const actionConfig: any = {
    dashboard: {},
    wizard: {},
    "root.node": {
      create: intl.formatMessage({
        id: "virtualization.create.zone",
        defaultMessage: "新建数据中心",
      }),
      settings: intl.formatMessage({ id: "settings", defaultMessage: "设置" }),
    },
    vm: {
      recover: intl.formatMessage({ id: "recover", defaultMessage: "还原" }),
      expunge: intl.formatMessage({
        id: "expunge",
        defaultMessage: "彻底删除",
      }),
      "virtualization.attach.scsi.lun": intl.formatMessage({
        id: "scsiLun.attach.vm",
        defaultMessage: "Lun加载虚拟机",
      }),
      "virtualization.detach.scsi.lun": intl.formatMessage({
        id: "scsiLun.detach.vm",
        defaultMessage: "Lun卸载虚拟机",
      }),
      "attach.alarm": intl.formatMessage({
        id: "add.alarm",
        defaultMessage: "添加报警器",
      }),
      "detach.alarm": intl.formatMessage({
        id: "remove.alarm",
        defaultMessage: "移除报警器",
      }),
      "volume.attach.vm": intl.formatMessage({
        id: "volume.attach.vm",
        defaultMessage: "云盘加载云主机",
      }),
      "volume.detach.vm": intl.formatMessage({
        id: "volume.detach.vm",
        defaultMessage: "云盘卸载云主机",
      }),
      "vm.export.url": intl.formatMessage({
        id: "vm.export.url",
        defaultMessage: "复制URL",
      }),
      "vm.export.download": intl.formatMessage({
        id: "vm.export.download",
        defaultMessage: "下载",
      }),
      "vm.export.delete": intl.formatMessage({
        id: "vm.export.delete",
        defaultMessage: "删除导出云主机记录",
      }),
      "vm.group.add.vm": intl.formatMessage({
        id: "vm.group.add.vm",
        defaultMessage: "云主机调度组添加云主机",
      }),
      "vm.group.remove.vm": intl.formatMessage({
        id: "vm.group.remove.vm",
        defaultMessage: "云主机调度组移除云主机",
      }),
      "virtualization.create.instance": intl.formatMessage({
        id: "virtualization.create.instance",
        defaultMessage: "创建虚拟机",
      }),
      "virtualization.start": intl.formatMessage({
        id: "power.start",
        defaultMessage: "开机",
      }),
      "virtualization.stop": intl.formatMessage({
        id: "power.stop",
        defaultMessage: "关机",
      }),
      "virtualization.reboot": intl.formatMessage({
        id: "reboot",
        defaultMessage: "",
      }),
      "virtualization.resume": intl.formatMessage({
        id: "virtualization.resume",
        defaultMessage: "",
      }),
      "virtualization.pause": intl.formatMessage({
        id: "pause",
        defaultMessage: "",
      }),
      "virtualization.force.stop": intl.formatMessage({
        id: "power.force.stop",
        defaultMessage: "",
      }),
      "virtualization.shutdown": intl.formatMessage({
        id: "shutdown",
        defaultMessage: "",
      }),
      "virtualization.console": intl.formatMessage({
        id: "openConsole",
        defaultMessage: "打开控制台",
      }),
      "virtualization.install.guest.tool": intl.formatMessage({
        id: "virtualization.install.guest.tool",
        defaultMessage: "",
      }),
      "virtualization.reinstall.guest.tool": intl.formatMessage({
        id: "reinstall.guest.tool",
        defaultMessage: "",
      }),
      "virtualization.batch.create.snapshot": intl.formatMessage({
        id: "batch.create.snapshot",
        defaultMessage: "批量创建快照",
      }),
      "virtualization.clone": intl.formatMessage({
        id: "virtualization.clone.to.vm",
        defaultMessage: "",
      }),
      "virtualization.clone.to.template": intl.formatMessage({
        id: "virtualization.clone.to.template",
        defaultMessage: "",
      }),
      "virtualization.create.snapshot": intl.formatMessage({
        id: "create.snapshot",
        defaultMessage: "",
      }),
      "virtualization.create.image": intl.formatMessage({
        id: "create.image",
        defaultMessage: "",
      }),
      "virtualization.migrate.change.host": intl.formatMessage({
        id: "virtualization.migrate.change.host",
        defaultMessage: "",
      }),
      "virtualization.change.data.storage": intl.formatMessage({
        id: "virtualization.change.data.storage",
        defaultMessage: "",
      }),
      "virtualization.change.host.and.data.storage": intl.formatMessage({
        id: "virtualization.change.host.and.data.storage",
        defaultMessage: "",
      }),
      "virtualization.batch.migrate.host": intl.formatMessage({
        id: "virtualization.batchMigrate.host",
        defaultMessage: "批量更改主机",
      }),
      "virtualization.batch.change.data.storage": intl.formatMessage({
        id: "virtualization.batchChange.data.storage",
        defaultMessage: "批量更改数据存储",
      }),
      "virtualization.batch.change.host.and.data.storage": intl.formatMessage({
        id: "virtualization.batchChange.host.and.data.storage	",
        defaultMessage: "批量更改主机和数据存储",
      }),
      "virtualization.vm.flatten": intl.formatMessage({
        id: "virtualization.vm.flatten",
        defaultMessage: "扁平合并",
      }),
      "virtualization.create.backup.vm": intl.formatMessage({
        id: "create.vmBackup",
        defaultMessage: "",
      }),
      "virtualization.vm.bind.backup.job": intl.formatMessage({
        id: "bind.backup.task",
        defaultMessage: "",
      }),
      "virtualization.transform.to.template": intl.formatMessage({
        id: "virtualization.transform.to.template",
        defaultMessage: "",
      }),
      "virtualization.export.ova.template": intl.formatMessage({
        id: "export.ova.template",
        defaultMessage: "",
      }),
      "virtualization.assign.start.host": intl.formatMessage({
        id: "virtualization.assign.start.host",
        defaultMessage: "指定主机启动",
      }),
      "virtualization.edit.name.and.description": intl.formatMessage({
        id: "edit.name.and.description",
        defaultMessage: "编辑名称简介",
      }),
      "virtualization.edit.config": intl.formatMessage({
        id: "virtualization.edit.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.tag.management": intl.formatMessage({
        id: "tag.management",
        defaultMessage: "",
      }),
      "virtualization.set.resource.attribute": intl.formatMessage({
        id: "set.resource.attribute",
        defaultMessage: "",
      }),
      "virtualization.reset.vm": intl.formatMessage({
        id: "virtualization.reset.vm",
        defaultMessage: "",
      }),
      "update.data.encryption.key": intl.formatMessage({
        id: "update.data.encryption.key",
        defaultMessage: "",
      }),
      "virtualization.nic.sync.config": intl.formatMessage({
        id: "virtualization.nic.sync.config",
        defaultMessage: "",
      }),
      "set.share.type": intl.formatMessage({
        id: "set.share.type",
        defaultMessage: "设置共享模式",
      }),
      "virtualization.change.group": intl.formatMessage({
        id: "change.group",
        defaultMessage: "",
      }),
      "virtualization.change.owner": intl.formatMessage({
        id: "change.owner",
        defaultMessage: "",
      }),
      "virtualization.edit.vm.normal.config": intl.formatMessage({
        id: "virtualization.edit.normal.config",
        defaultMessage: "",
      }),
      "virtualization.edit.vm.remote.console": intl.formatMessage({
        id: "virtualization.edit.vm.remote.console",
        defaultMessage: "",
      }),
      "virtualization.set.sshkey": intl.formatMessage({
        id: "virtualization.set.sshkey",
        defaultMessage: "",
      }),
      "virtualization.change.vm.password": intl.formatMessage({
        id: "virtualization.set.vm.password",
        defaultMessage: "",
      }),
      "virtualization.edit.vm.tools.config": intl.formatMessage({
        id: "virtualization.edit.vm.tools",
        defaultMessage: "",
      }),
      "virtualization.edit.boot.config": intl.formatMessage({
        id: "virtualization.edit.boot.config",
        defaultMessage: "",
      }),
      "virtualization.edit.other.config": intl.formatMessage({
        id: "virtualization.edit.other.config",
        defaultMessage: "",
      }),
      "share.resource": intl.formatMessage({
        id: "share.resource",
        defaultMessage: "共享资源",
      }),
      "cancel.share": intl.formatMessage({
        id: "cancel.share",
        defaultMessage: "取消共享",
      }),
      "virtualization.move.to.trash": intl.formatMessage({
        id: "move.to.trash",
        defaultMessage: "移到回收站",
      }),
      "virtualization.tag.attach.vm": intl.formatMessage({
        id: "virtualization.associate.vm",
        defaultMessage: "标签绑定虚拟机",
      }),
      "virtualization.tag.detach.vm": intl.formatMessage({
        id: "virtualization.disassociate.vm",
        defaultMessage: "标签解绑虚拟机",
      }),
      "virtualization.backup.job.enable": intl.formatMessage({
        id: "virtualization.enable.backup.job.for.vm",
        defaultMessage: "虚拟机启用备份任务",
      }),
      "virtualization.backup.job.disable": intl.formatMessage({
        id: "virtualization.disable.backup.job.for.vm",
        defaultMessage: "虚拟机停用备份任务",
      }),
      editBackupPriority: intl.formatMessage({
        id: "virtualization.edit.buckup.job.priority",
        defaultMessage: "修改备份计划优先级",
      }),
      backupPolicyAttachVm: intl.formatMessage({
        id: "virtualization.bind.vm",
        defaultMessage: "绑定虚拟机",
      }),
      backupPolicyDetachVm: intl.formatMessage({
        id: "virtualization.unbind.vm",
        defaultMessage: "解绑虚拟机",
      }),
      "virtualization.snapshotStrategy.attachVm": intl.formatMessage({
        id: "add.vm",
        defaultMessage: "添加虚拟机",
      }),
      "virtualization.snapshotStrategy.detachVm": intl.formatMessage({
        id: "remove.vm",
        defaultMessage: "移除虚拟机",
      }),
      "virtualization.console.shortcut.paste": intl.formatMessage({
        id: "virtualization.console.shortcut.paste",
        defaultMessage: "控制台/本地工具粘贴命令",
      }),
      "virtualization.console.shortcut.command": intl.formatMessage({
        id: "virtualization.console.shortcut.command",
        defaultMessage: "控制台/命令工具",
      }),
      "virtualization.console.shortcut.power": intl.formatMessage({
        id: "virtualization.console.shortcut.power",
        defaultMessage: "控制台/电源工具",
      }),
      "virtualization.console.shortcut.settings": intl.formatMessage({
        id: "virtualization.console.shortcut.settings",
        defaultMessage: "控制台/只读模式",
      }),
    },
    cluster: {
      "add.host": intl.formatMessage({
        id: "add.host",
        defaultMessage: "添加主机",
      }),
      "virtualization.create.instance": intl.formatMessage({
        id: "virtualization.create.instance.from.cluster",
        defaultMessage: "创建虚拟机",
      }),
      "create.l3Network": intl.formatMessage({
        id: "virtualization.cluster.create.l3Network",
        defaultMessage: "新建分布式交换机",
      }),
      "add.dataStorage": intl.formatMessage({
        id: "add.dataStorage",
        defaultMessage: "添加数据存储",
      }),
      "virtualization.create.cluster": intl.formatMessage({
        id: "virtualization.create.cluster",
        defaultMessage: "创建集群",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "modify.config": intl.formatMessage({
        id: "modify.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.modify.network.setting": intl.formatMessage({
        id: "virtualization.modify.network.setting",
        defaultMessage: "修改集群网络",
      }),
      "virtualization.modify.resource.config": intl.formatMessage({
        id: "virtualization.modify.resource.config",
        defaultMessage: "修改集群超配",
      }),
      "virtualization.modify.host.setting": intl.formatMessage({
        id: "virtualization.modify.host.setting",
        defaultMessage: "修改主机设置",
      }),
      "virtualization.modify.vm.setting": intl.formatMessage({
        id: "virtualization.modify.vm.setting",
        defaultMessage: "修改虚拟机设置",
      }),
      "attach.in.virtualization.primary.storage": intl.formatMessage({
        id: "attach",
        defaultMessage: "加载",
      }),
      "detach.in.virtualization.primary.storage": intl.formatMessage({
        id: "detach",
        defaultMessage: "卸载",
      }),
      "virtualization.attach.to.l2.network": intl.formatMessage({
        id: "virtualization.attach.cluster",
        defaultMessage: "加载",
      }),
      "virtualization.detach.from.l2.network": intl.formatMessage({
        id: "virtualization.detach.cluster",
        defaultMessage: "卸载",
      }),
      "virtualization.iscsi.server.attach.cluster": intl.formatMessage({
        id: "attach",
        defaultMessage: "加载",
      }),
      "virtualization.iscsi.server.detach.cluster": intl.formatMessage({
        id: "detach",
        defaultMessage: "卸载",
      }),
      "virtualization.attach.l2.network": intl.formatMessage({
        id: "virtualization.attach.l2.network",
        defaultMessage: "加载分布式交换机",
      }),
      "virtualization.detach.l2.network": intl.formatMessage({
        id: "virtualization.detach.l2.network",
        defaultMessage: "卸载分布式交换机",
      }),
      "virtualization.attach.primaryStorage": intl.formatMessage({
        id: "virtualization.attach.primaryStorage",
        defaultMessage: "加载数据存储",
      }),
      "virtualization.detach.primaryStorage": intl.formatMessage({
        id: "virtualization.detach.primaryStorage",
        defaultMessage: "卸载数据存储",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "virtualization.nvmeServer.attach.cluster": intl.formatMessage({
        id: "virtualization.attach",
        defaultMessage: "加载",
      }),
      "virtualization.nvmeServer.detach.cluster": intl.formatMessage({
        id: "virtualization.detach",
        defaultMessage: "卸载",
      }),
    },
    host: {
      "create.instance": intl.formatMessage({
        id: "create.instance",
        defaultMessage: "新建虚拟机",
      }),
      "virtualization.add.host": intl.formatMessage({
        id: "virtualization.add.host",
        defaultMessage: "添加主机",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      reconnection: intl.formatMessage({
        id: "reconnect",
        defaultMessage: "重连",
      }),
      "power.control.power.on": intl.formatMessage({
        id: "power.on",
        defaultMessage: "",
      }),
      "power.control.power.off": intl.formatMessage({
        id: "power.off",
        defaultMessage: "",
      }),
      "power.control.reboot": intl.formatMessage({
        id: "reboot",
        defaultMessage: "",
      }),
      maintenance: intl.formatMessage({
        id: "enter.maintenanceMode",
        defaultMessage: "进入维护模式",
      }),
      "exit.maintenanceMode": intl.formatMessage({
        id: "exit.maintenanceMode",
        defaultMessage: "退出维护模式",
      }),
      "enter.web.terminal": intl.formatMessage({
        id: "enter.web.terminal",
        defaultMessage: "进入Web终端",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.zskernel.create": intl.formatMessage({
        id: "virtualization.zskernel.create",
        defaultMessage: "新建Kernel适配器",
      }),
      "tag.management": intl.formatMessage({
        id: "tag.management",
        defaultMessage: "",
      }),
      "virtualization.set.resource.attribute": intl.formatMessage({
        id: "set.resource.attribute",
        defaultMessage: "",
      }),
      "update.ipmi.info": intl.formatMessage({
        id: "update.ipmi.info",
        defaultMessage: "更新IPMI信息",
      }),
      "update.ssh.info": intl.formatMessage({
        id: "update.ssh.info",
        defaultMessage: "更新SSH信息",
      }),
      "modify.password": intl.formatMessage({
        id: "update.ssh.password",
        defaultMessage: "更新SSH密码",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "attach.alarm": intl.formatMessage({
        id: "attach.alarm",
        defaultMessage: "报警器添加物理机",
      }),
      "detach.alarm": intl.formatMessage({
        id: "detach.alarm",
        defaultMessage: "报警器移除物理机",
      }),
      "host.group.add.host": intl.formatMessage({
        id: "host.group.add.host",
        defaultMessage: "物理机调度组添加物理",
      }),
      "host.group.remove.host": intl.formatMessage({
        id: "host.group.remove.host",
        defaultMessage: "物理机调度组移除物理机",
      }),
      "virtualization.tag.attach.host": intl.formatMessage({
        id: "associate",
        defaultMessage: "绑定",
      }),
      "virtualization.tag.detach.tag": intl.formatMessage({
        id: "disassociate",
        defaultMessage: "解绑",
      }),
      "attach.to.l2VSwitch": intl.formatMessage({
        id: "join.bond",
        defaultMessage: "加入上行链路",
      }),
      "host.gpu.enable": intl.formatMessage({
        id: "enable",
        defaultMessage: "启用",
      }),
      "host.gpu.disable": intl.formatMessage({
        id: "disable",
        defaultMessage: "停用",
      }),
      "host.gpu.set.share.type": intl.formatMessage({
        id: "set.shareMode",
        defaultMessage: "设置共享模式",
      }),
      "host.gpu.generate": intl.formatMessage({
        id: "virtual.generate",
        defaultMessage: "虚拟化切割",
      }),
      "host.gpu.ungenerate": intl.formatMessage({
        id: "virtual.ungenerate",
        defaultMessage: "虚拟化还原",
      }),
      "virtualization.toggle.passthrough": intl.formatMessage({
        id: "toggle.passthrough",
        defaultMessage: "直通切换",
      }),
      "edit.physicalNic": intl.formatMessage({
        id: "edit.description",
        defaultMessage: "编辑简介",
      }),
      "edit.ip.address": intl.formatMessage({
        id: "modify.ip.address",
        defaultMessage: "修改IP地址",
      }),
      "host.phynic.sriov.generate": intl.formatMessage({
        id: "sriovGenerate",
        defaultMessage: "SR-IOV切割",
      }),
      "host.phynic.sriov.ungenerate": intl.formatMessage({
        id: "sriovUngenerate",
        defaultMessage: "SR-IOV还原",
      }),
      "edit.lldpMode": intl.formatMessage({
        id: "edit.lldpMode",
        defaultMessage: "修改",
      }),
      "batche.modify.lldpMode": intl.formatMessage({
        id: "batche.modify.lldpMode",
        defaultMessage: "批量修改LLDP模式",
      }),
      "modify.lldpMode": intl.formatMessage({
        id: "modify.lldpMode",
        defaultMessage: "修改网卡LLDP模式",
      }),
      "config.sriov": intl.formatMessage({
        id: "config.sriov",
        defaultMessage: "配置SR-IOV",
      }),
      "virtualization.edit": intl.formatMessage({
        id: "host.edit.iqn.nqn",
        defaultMessage: "修改标识符",
      }),
      "host.usb.rename": intl.formatMessage({
        id: "update.usb",
        defaultMessage: "修改设备名",
      }),
      "host.usb.start": intl.formatMessage({
        id: "enable",
        defaultMessage: "启用",
      }),
      "host.usb.stop": intl.formatMessage({
        id: "disbale",
        defaultMessage: "停用",
      }),
      "set.shareType": intl.formatMessage({
        id: "set.share.type",
        defaultMessage: "设置共享模式",
      }),
      "host.usb.attach.vm": intl.formatMessage({
        id: "attach.vm",
        defaultMessage: "加载云主机",
      }),
      "host.usb.detach.vm": intl.formatMessage({
        id: "detach.vm",
        defaultMessage: "卸载云主机",
      }),
      "host.vgpu.enable": intl.formatMessage({
        id: "enable",
        defaultMessage: "启用",
      }),
      "host.vgpu.disable": intl.formatMessage({
        id: "disable",
        defaultMessage: "停用",
      }),
      "host.vgpu.set.share.type": intl.formatMessage({
        id: "set.shareMode",
        defaultMessage: "设置共享模式",
      }),
    },
    zone: {
      "virtualization.create.cluster": intl.formatMessage({
        id: "virtualization.create.cluster",
        defaultMessage: "新建集群",
      }),
      "virtualization.create.baremetal.clsuter": intl.formatMessage({
        id: "create.baremetal.clsuter",
        defaultMessage: "新建裸金属集群",
      }),
      "virtualization.add.dataStore": intl.formatMessage({
        id: "virtualization.add.dataStore",
        defaultMessage: "添加数据存储",
      }),
      "virtualization.add.imageStore": intl.formatMessage({
        id: "virtualization.add.imageStore",
        defaultMessage: "添加镜像存储",
      }),
      "virtualization.create.l2network": intl.formatMessage({
        id: "virtualization.create.l2network",
        defaultMessage: "新建分布式交换机",
      }),
      "virtualization.create.instance.group": intl.formatMessage({
        id: "virtualization.create.instance.group",
        defaultMessage: "新建虚拟机分组",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "create.zone": intl.formatMessage({
        id: "create.zone",
        defaultMessage: "创建区域",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      load: intl.formatMessage({
        id: "remoteBackupServer.attach.zone",
        defaultMessage: "远端服务器加载区域",
      }),
      uninstall: intl.formatMessage({
        id: "remoteBackupServer.detach.zone",
        defaultMessage: "远端服务器卸载区域",
      }),
      create: intl.formatMessage({
        id: "virtualization.create.zone",
        defaultMessage: "新建数据中心",
      }),
    },
    "vm.dir.group": {
      "virtualization.create.sub.directory": intl.formatMessage({
        id: "create.sub.directory",
        defaultMessage: "新建子分组",
      }),
      "virtualization.create.vm": intl.formatMessage({
        id: "create.vm",
        defaultMessage: "新建虚拟机",
      }),
      edit: intl.formatMessage({ id: "edit.name", defaultMessage: "编辑名称" }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "vm.spec": {
      "virtualization.create.vm.spec": intl.formatMessage({
        id: "create.vm.spec",
        defaultMessage: "新建虚拟机规范",
      }),
      "virtualization.edit.name.desc": intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      "virtualization.edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
    },
    "kms.provider": {
      create: intl.formatMessage({
        id: "create.kms.provider",
        defaultMessage: "Add Key Provider",
      }),
      "set.default": intl.formatMessage({
        id: "set.defaults",
        defaultMessage: "Set as Default",
      }),
      "edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "Modify Configuration",
      }),
      backup: intl.formatMessage({ id: "backup", defaultMessage: "Backup" }),
      restore: intl.formatMessage({ id: "restore", defaultMessage: "Restore" }),
      "update.data.encryption.key": intl.formatMessage({
        id: "update.data.encryption.key",
        defaultMessage: "Rekey",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "Delete" }),
    },
    "backup.storage": {
      "add.backup.storage": intl.formatMessage({
        id: "add.backupStorage",
        defaultMessage: "添加镜像服务器",
      }),
      "add.image": intl.formatMessage({
        id: "add.image",
        defaultMessage: "添加镜像",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      reconnect: intl.formatMessage({
        id: "reconnect",
        defaultMessage: "重连",
      }),
      "virtualization.edit.nameandDescription": intl.formatMessage({
        id: "virtualization.edit.nameandDescription",
        defaultMessage: "编辑名称简介",
      }),
      "modify.config": intl.formatMessage({
        id: "modify.config",
        defaultMessage: "修改配置",
      }),
      "modify.advance.settings": intl.formatMessage({
        id: "modify.advance.settings",
        defaultMessage: "修改高级设置",
      }),
      "data.clean": intl.formatMessage({
        id: "data.clean",
        defaultMessage: "数据清理",
      }),
      "update.password": intl.formatMessage({
        id: "update.password",
        defaultMessage: "更新密码",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "attach.alarm": intl.formatMessage({ id: "add", defaultMessage: "添加" }),
      "detach.alarm": intl.formatMessage({
        id: "remove",
        defaultMessage: "移除",
      }),
      "backup.storage.add.ceph.mon": intl.formatMessage({
        id: "add.monNode",
        defaultMessage: "添加监控节点",
      }),
      "backup.storage.modify.ssh.username": intl.formatMessage({
        id: "change.sshUsername",
        defaultMessage: "修改SSH用户名",
      }),
      "backup.storage.modify.ssh.password": intl.formatMessage({
        id: "change.sshPassword",
        defaultMessage: "修改SSH密码",
      }),
      "backup.storage.modify.ssh.port": intl.formatMessage({
        id: "change.sshPort",
        defaultMessage: "修改SSH端口",
      }),
      "backup.storage.modify.mon.port": intl.formatMessage({
        id: "change.monPort",
        defaultMessage: "修改Mon端口",
      }),
      "backup.storage.delete.ceph.mon": intl.formatMessage({
        id: "delete.monNode",
        defaultMessage: "删除监控节点",
      }),
      "backup.storage.cleanup": intl.formatMessage({
        id: "cleanup",
        defaultMessage: "清理",
      }),
    },
    image: {
      "add.image": intl.formatMessage({
        id: "add.image",
        defaultMessage: "添加镜像",
      }),
      "virtualization.create.vm": intl.formatMessage({
        id: "virtualization.create.vm",
        defaultMessage: "创建虚拟机",
      }),
      "export.image": intl.formatMessage({
        id: "export.image",
        defaultMessage: "导出",
      }),
      "sync.image": intl.formatMessage({
        id: "sync.image",
        defaultMessage: "同步镜像",
      }),
      "virtualization.edit.nameandDescription": intl.formatMessage({
        id: "virtualization.edit.nameandDescription",
        defaultMessage: "编辑名称简介",
      }),
      "modify.config": intl.formatMessage({
        id: "modify.config",
        defaultMessage: "修改配置",
      }),
      "storage.migrate": intl.formatMessage({
        id: "image.migrate.changeBackupStorage",
        defaultMessage: "更改镜像服务器",
      }),
      "set.share.type": intl.formatMessage({
        id: "set.shareMode",
        defaultMessage: "设置共享模式",
      }),
      "share.resource": intl.formatMessage({
        id: "share.resource",
        defaultMessage: "共享资源",
      }),
      "cancel.share": intl.formatMessage({
        id: "cancel.share",
        defaultMessage: "取消共享",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      recover: intl.formatMessage({ id: "recover", defaultMessage: "还原" }),
      expunge: intl.formatMessage({
        id: "expunge",
        defaultMessage: "彻底删除",
      }),
      download: intl.formatMessage({ id: "download", defaultMessage: "下载" }),
      "copy.url": intl.formatMessage({
        id: "copy.url",
        defaultMessage: "复制URL",
      }),
      "delete.exported": intl.formatMessage({
        id: "export.list.delete",
        defaultMessage: "导出清单删除",
      }),
    },
    "vm.template": {
      "create.instance": intl.formatMessage({
        id: "create.instance",
        defaultMessage: "新建虚拟机",
      }),
      "transform.to.instance": intl.formatMessage({
        id: "transform.to.instance",
        defaultMessage: "转换为虚拟机",
      }),
      edit: intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      "edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "set.share.type": intl.formatMessage({
        id: "set.share.type",
        defaultMessage: "设置共享模式",
      }),
      "change.owner": intl.formatMessage({
        id: "change.owner",
        defaultMessage: "更改所有者",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "share.resource": intl.formatMessage({
        id: "share.resource",
        defaultMessage: "共享资源",
      }),
      "cancel.share": intl.formatMessage({
        id: "cancel.share",
        defaultMessage: "取消共享",
      }),
    },
    "primary.storage": {
      "add.data.storage": intl.formatMessage({
        id: "add.data.storage",
        defaultMessage: "添加数据存储",
      }),
      "register.vm": intl.formatMessage({
        id: "register.vm",
        defaultMessage: "注册虚拟机",
      }),
      start: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      stop: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      reconnection: intl.formatMessage({
        id: "reconnection",
        defaultMessage: "重连",
      }),
      maintenance: intl.formatMessage({
        id: "enter.maintenanceMode",
        defaultMessage: "进入维护模式",
      }),
      "set.ceph.token": intl.formatMessage({
        id: "set.ceph.access.token",
        defaultMessage: "设置Ceph企业版访问令牌",
      }),
      "edit.name.description": intl.formatMessage({
        id: "edit.name.description",
        defaultMessage: "编辑名称简介",
      }),
      "update.password": intl.formatMessage({
        id: "update.password",
        defaultMessage: "更新密码",
      }),
      "virtualization.modify.advanced.config": intl.formatMessage({
        id: "virtualization.modify.advanced.config",
        defaultMessage: "修改高级设置",
      }),
      "virtualization.set.resource.attribute": intl.formatMessage({
        id: "set.resource.attribute",
        defaultMessage: "设置自定义属性",
      }),
      "consistency.check": intl.formatMessage({
        id: "consistency.check",
        defaultMessage: "一致性检查",
      }),
      "virtualization.primarystorage.attach.to.cluster": intl.formatMessage({
        id: "attach.cluster",
        defaultMessage: "加载集群",
      }),
      "virtualization.detach.from.cluster": intl.formatMessage({
        id: "detach.cluster",
        defaultMessage: "卸载集群",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "attach.alarm": intl.formatMessage({
        id: "alarm.add.primaryStorage",
        defaultMessage: "报警器添加主存储",
      }),
      "detach.alarm": intl.formatMessage({
        id: "alarm.remove.primaryStorage",
        defaultMessage: "报警器移除主存储",
      }),
      "primary.storage.add.ceph.mon": intl.formatMessage({
        id: "add.monNode",
        defaultMessage: "添加监控节点",
      }),
      "primary.storage.modify.ssh.username": intl.formatMessage({
        id: "change.sshUsername",
        defaultMessage: "修改SSH用户名",
      }),
      "primary.storage.modify.ssh.password": intl.formatMessage({
        id: "change.sshPassword",
        defaultMessage: "修改SSH密码",
      }),
      "primary.storage.modify.ssh.port": intl.formatMessage({
        id: "change.sshPort",
        defaultMessage: "修改SSH端口",
      }),
      "primary.storage.modify.mon.port": intl.formatMessage({
        id: "change.monPort",
        defaultMessage: "修改Mon端口",
      }),
      "primary.storage.delete.ceph.mon": intl.formatMessage({
        id: "delete.monNode",
        defaultMessage: "删除监控节点",
      }),
      "primary.storage.cleanup": intl.formatMessage({
        id: "cleanup",
        defaultMessage: "清理",
      }),
    },
    "l2.network": {
      "virtualization.create.l2.network": intl.formatMessage({
        id: "virtualization.create.l2.network",
        defaultMessage: "创建分布式交换机",
      }),
      "attach.in.baremetal.cluster": intl.formatMessage({
        id: "baremetal.cluster.attach.l2Network",
        defaultMessage: "裸金属集群加载二层网络",
      }),
      "detach.in.baremetal.cluster": intl.formatMessage({
        id: "baremetal.cluster.detach.l2Network",
        defaultMessage: "裸金属集群卸载二层网络",
      }),
      "virtualization.create.l3network": intl.formatMessage({
        id: "virtualization.create.l3network",
        defaultMessage: "新建分布式端口组",
      }),
      "virtualization.edit.nameandDescription": intl.formatMessage({
        id: "edit.nameandDescription",
        defaultMessage: "编辑名称简介",
      }),
      "virtualization.set.resource.attribute": intl.formatMessage({
        id: "set.resource.attribute",
        defaultMessage: "设置自定义属性",
      }),
      "virtualization.set.shareType": intl.formatMessage({
        id: "set.shareType",
        defaultMessage: "设置共享模式",
      }),
      "share.resource": intl.formatMessage({
        id: "share.resource",
        defaultMessage: "共享资源",
      }),
      "cancel.share": intl.formatMessage({
        id: "cancel.share",
        defaultMessage: "取消共享",
      }),
      "virtualization.attach.cluster": intl.formatMessage({
        id: "add.cluster",
        defaultMessage: "加载集群",
      }),
      "virtualization.detach.cluster": intl.formatMessage({
        id: "detach.cluster",
        defaultMessage: "卸载集群",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
    },
    "flat.network": {
      "virtualization.create": intl.formatMessage({
        id: "newCreate",
        defaultMessage: "新建分布式端口组",
      }),
      "virtualization.add.ipv4.range": intl.formatMessage({
        id: "add.Ipv4NetworkRange",
        defaultMessage: "添加IPV4网络段",
      }),
      "virtualization.add.ipv6.ipRange": intl.formatMessage({
        id: "add.ipv6NetworkRange",
        defaultMessage: "添加IPv6网络段",
      }),
      "virtualization.add.dns": intl.formatMessage({
        id: "add.dns",
        defaultMessage: "添加DNS",
      }),
      "virtualization.create.hostKernelInterface": intl.formatMessage({
        id: "virtualization.create.hostKernelInterface",
        defaultMessage: "创建ZSKernel适配器",
      }),
      "virtualization.edit.name.and.description": intl.formatMessage({
        id: "edit.name.and.description",
        defaultMessage: "编辑名称简介",
      }),
      "virtualization.edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.set.resource.attribute": intl.formatMessage({
        id: "set.resource.attribute",
        defaultMessage: "设置自定义属性",
      }),
      "virtualization.set.shareType": intl.formatMessage({
        id: "set.shareType",
        defaultMessage: "设置共享模式",
      }),
      "share.resource": intl.formatMessage({
        id: "share.resource",
        defaultMessage: "共享资源",
      }),
      "cancel.share": intl.formatMessage({
        id: "cancel.share",
        defaultMessage: "取消共享",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
      "virtualization.create.l3network": intl.formatMessage({
        id: "virtualization.create.l3network",
        defaultMessage: "新建分布式端口组",
      }),
    },
    "security.group": {
      "create.security.group": intl.formatMessage({
        id: "create.securityGroup",
        defaultMessage: "新建安全组",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      "virtualization.edit.nameandDescription": intl.formatMessage({
        id: "edit.nameandDescription",
        defaultMessage: "编辑名称简介",
      }),
      "import.secrurityGroup.rules": intl.formatMessage({
        id: "import.secrurityGroup.rules",
        defaultMessage: "导入规则",
      }),
      "export.secrurityGroup.rules": intl.formatMessage({
        id: "export.secrurityGroup.rules",
        defaultMessage: "导出规则",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "bind.nic": intl.formatMessage({
        id: "securityGroup.bind.nic",
        defaultMessage: "安全组绑定网卡",
      }),
      "unbind.nic": intl.formatMessage({
        id: "securityGroup.unbind.nic",
        defaultMessage: "安全组解绑网卡",
      }),
    },
    "baremetal.cluster": {
      "add.baremetal.chassis": intl.formatMessage({
        id: "add.baremetal.chassis",
        defaultMessage: "添加裸金属设备",
      }),
      "add.baremetal.instance": intl.formatMessage({
        id: "add.baremetal.instance",
        defaultMessage: "新建裸金属主机",
      }),
      "create.baremetal.cluster": intl.formatMessage({
        id: "create.baremetal.cluster",
        defaultMessage: "创建裸金属集群",
      }),
      edit: intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      "create.l2Network": intl.formatMessage({
        id: "create.l2Network",
        defaultMessage: "新建分布式交换机",
      }),
      "attach.l2network": intl.formatMessage({
        id: "attach.l2Network",
        defaultMessage: "加载二层网络",
      }),
      "detach.l2network": intl.formatMessage({
        id: "detach.l2Network",
        defaultMessage: "卸载二层网络",
      }),
      "config.pxeServer": intl.formatMessage({
        id: "config.pxeServer",
        defaultMessage: "配置部署服务器",
      }),
      "reconnect.pxe.server": intl.formatMessage({
        id: "reconnect.pxe.server",
        defaultMessage: "重连部署服务器",
      }),
      "detach.pxe.server": intl.formatMessage({
        id: "detach.pxeServer",
        defaultMessage: "卸载部署服务器",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "attach.in.pxe.server": intl.formatMessage({
        id: "pxe.server.attach.baremetalCluster",
        defaultMessage: "部署服务器加载裸金属集群",
      }),
      "detach.in.pxe.server": intl.formatMessage({
        id: "pxe.server.detach.baremetalCluster",
        defaultMessage: "部署服务器卸载裸金属集群",
      }),
    },
    "baremetal.chassis": {
      "add.baremetal.chassis": intl.formatMessage({
        id: "add.baremetalChassis",
        defaultMessage: "添加裸金属设备",
      }),
      "add.baremetal.instance": intl.formatMessage({
        id: "add.baremetal.instance",
        defaultMessage: "新建裸金属主机",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      "power.on.chassis": intl.formatMessage({
        id: "powerOn",
        defaultMessage: "",
      }),
      "power.off.chassis": intl.formatMessage({
        id: "power.stop",
        defaultMessage: "",
      }),
      "reboot.chassis": intl.formatMessage({
        id: "restart",
        defaultMessage: "",
      }),
      "open.console": intl.formatMessage({
        id: "open.console",
        defaultMessage: "打开控制台",
      }),
      edit: intl.formatMessage({
        id: "edit.name.description",
        defaultMessage: "编辑",
      }),
      "get.hardware.info": intl.formatMessage({
        id: "get.hardwareInfo",
        defaultMessage: "获取硬件信息",
      }),
      "update.bareMetalChassis.ipmiInfo": intl.formatMessage({
        id: "update.bareMetalChassis.ipmiInfo",
        defaultMessage: " 更新IPMI信息",
      }),
      "delete.baremetal.chassis": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
    },
    "baremetal.instance": {
      "creat.baremetal.instance": intl.formatMessage({
        id: "create.baremetalInstance",
        defaultMessage: "创建裸金属主机",
      }),
      start: intl.formatMessage({ id: "start", defaultMessage: "启动" }),
      stop: intl.formatMessage({ id: "stop", defaultMessage: "停止" }),
      rebort: intl.formatMessage({ id: "rebort", defaultMessage: "重启" }),
      "open.console": intl.formatMessage({
        id: "open.console",
        defaultMessage: "打开控制台",
      }),
      edit: intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      "tag.management": intl.formatMessage({
        id: "tag.management",
        defaultMessage: "标签管理",
      }),
      "virtualization.set.resource.attribute": intl.formatMessage({
        id: "set.resource.attribute",
        defaultMessage: "",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      recover: intl.formatMessage({ id: "recover", defaultMessage: "还原" }),
      expunge: intl.formatMessage({
        id: "expunge",
        defaultMessage: "彻底删除",
      }),
      "attach.alarm": intl.formatMessage({
        id: "alarm.attach.baremetalInstance",
        defaultMessage: "报警器添加裸金属主机",
      }),
      "detach.alarm": intl.formatMessage({
        id: "alarm.detach.baremetalInstance",
        defaultMessage: "报警器移除裸金属主机",
      }),
    },
    "pre.config.template": {
      edit: intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑",
      }),
      "add.preconfigurationTemplate": intl.formatMessage({
        id: "add.preConfigurationTemplate",
        defaultMessage: "添加预配置模板",
      }),
      start: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      stop: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      donwload: intl.formatMessage({ id: "download", defaultMessage: "下载" }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "storage.overview": {},
    "storage.pool": {},
    "storage.pool.v6": {},
    "topology.management": {},
    "topology.management.v6": {},
    "storage.node": {},
    "storage.node.v6": {},
    "data.disk": {},
    "data.disk.v6": {},
    "cache.disk": {},
    "partitions.v6": {},
    "physical.disk": {},
    "storage.bucket": {},
    "storage.policy": {},
    "object.gateway": {},
    "object.user": {},
    "mn.monitoring": {},
    "dynamic.resource.ispatch.strategy": {
      "virtualization.enabled": intl.formatMessage({
        id: "virtualization.open",
        defaultMessage: "开启",
      }),
      "virtualization.closed": intl.formatMessage({
        id: "virtualization.closed",
        defaultMessage: "关闭",
      }),
      "close.dynamic.resource.ispatch": intl.formatMessage({
        id: "close.dynamic.resource.ispatch",
        defaultMessage: "关闭动态资源调度",
      }),
      stateScan: intl.formatMessage({
        id: "stateScan",
        defaultMessage: "状态扫描",
      }),
      "change.strategy": intl.formatMessage({
        id: "change.strategy",
        defaultMessage: "修改策略",
      }),
    },
    "vm.scheduling.rule": {
      "create.vmSchedulingRule": intl.formatMessage({
        id: "create.vmSchedulingRule",
        defaultMessage: "创建云主机调度策略",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      "modify.config": intl.formatMessage({
        id: " virtualization.modifyConfig",
        defaultMessage: "修改配置",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "vm.group": {
      "create.vm.group": intl.formatMessage({
        id: "create.vmGroup",
        defaultMessage: "创建云主机调度组",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "add.vm": intl.formatMessage({
        id: "add.vm",
        defaultMessage: "添加云主机",
      }),
      "remove.vm": intl.formatMessage({
        id: "remove.vm",
        defaultMessage: "移除云主机",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "host.group": {
      "create.host.group": intl.formatMessage({
        id: "create.hostGroup",
        defaultMessage: "创建物理机调度组",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "add.host": intl.formatMessage({
        id: "add.host",
        defaultMessage: "添加物理机",
      }),
      "remove.host": intl.formatMessage({
        id: "remove.host",
        defaultMessage: "移除物理机",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "ha.strategic": {},
    snapshot: {
      "create.snapshot": intl.formatMessage({
        id: "create.snapshot",
        defaultMessage: "创建快照",
      }),
      "create.vm": intl.formatMessage({
        id: "create.vm",
        defaultMessage: "创建云主机",
      }),
      "edit.name.description": intl.formatMessage({
        id: "edit.name.description",
        defaultMessage: "编辑名称简介",
      }),
      revert: intl.formatMessage({ id: "revert", defaultMessage: "恢复" }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      start: intl.formatMessage({ id: "start", defaultMessage: "启动" }),
      stop: intl.formatMessage({ id: "stop", defaultMessage: "停止" }),
    },
    "snapshot.strategy": {
      "virtualization.create": intl.formatMessage({
        id: "create.snapshot.strategy",
        defaultMessage: "新建快照策略",
      }),
      "virtualization.enable": intl.formatMessage({
        id: "enable.zsv",
        defaultMessage: "启用",
      }),
      "virtualization.disable": intl.formatMessage({
        id: "disable.zsv",
        defaultMessage: "停用",
      }),
      "virtualization.editNameDescription": intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      "virtualization.edit": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "delete.zsv",
        defaultMessage: "删除",
      }),
      "virtualization.snapshotStrategy.attachVm": intl.formatMessage({
        id: "add.vm",
        defaultMessage: "添加虚拟机",
      }),
      "virtualization.snapshotStrategy.detachVm": intl.formatMessage({
        id: "remove.vm",
        defaultMessage: "移除虚拟机",
      }),
    },
    "zsv.backup.data": {
      "create.backup": intl.formatMessage({
        id: "create.backup",
        defaultMessage: "创建备份",
      }),
      "overwrite.recovery": intl.formatMessage({
        id: "overwrite.recovery",
        defaultMessage: "覆盖恢复",
      }),
      "create.vm": intl.formatMessage({
        id: "create.vm",
        defaultMessage: "新建虚拟机",
      }),
      "sync.to.remote.backup.storage": intl.formatMessage({
        id: "sync.to.remote.backup.storage",
        defaultMessage: "同步到异地备份存储",
      }),
      "sync.to.local.backup.storage": intl.formatMessage({
        id: "sync.to.local.backup.storage",
        defaultMessage: "同步到本地备份存储",
      }),
      "change.owner": intl.formatMessage({
        id: "change.owner",
        defaultMessage: "更改所有者",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "local.backup.data.db": {
      "cover.revert": intl.formatMessage({
        id: "cover.revert",
        defaultMessage: "覆盖恢复",
      }),
      recover: intl.formatMessage({ id: "restore", defaultMessage: "还原" }),
      scan: intl.formatMessage({
        id: "scan.database.backup",
        defaultMessage: "扫描数据库备份",
      }),
      export: intl.formatMessage({ id: "export", defaultMessage: "导出" }),
      "sync.db.to.remote": intl.formatMessage({
        id: "sync.to.remote",
        defaultMessage: "同步到远端",
      }),
      "sync.to.local.backupStorage": intl.formatMessage({
        id: "sync.to.local.backupStorage",
        defaultMessage: "同步到本地备份存储",
      }),
      "sync.to.remote.backupStorage": intl.formatMessage({
        id: "sync.to.remote.backupStorage",
        defaultMessage: "同步到异地备份存储",
      }),
      "delete.db": intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "backup.job": {
      create: intl.formatMessage({
        id: "create.backup.policy",
        defaultMessage: "新建备份计划",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      triggerNow: intl.formatMessage({
        id: "backup.now",
        defaultMessage: "立即备份",
      }),
      editNameDesc: intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      editBasicConfig: intl.formatMessage({
        id: "edit.basic.config",
        defaultMessage: "修改基础配置",
      }),
      editBackupPolicy: intl.formatMessage({
        id: "edit.backup.policy",
        defaultMessage: "修改备份策略",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "zsv.backup.storage": {
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      reconnet: intl.formatMessage({ id: "reconnet", defaultMessage: "重连" }),
      "scan.backup.data": intl.formatMessage({
        id: "scan.backup.data",
        defaultMessage: "扫描备份数据",
      }),
      "data.clear": intl.formatMessage({
        id: "data.clear",
        defaultMessage: "数据清理",
      }),
      "edit.name.and.desc": intl.formatMessage({
        id: "edit.name.and.desc",
        defaultMessage: "编辑名称简介",
      }),
      "modify.config": intl.formatMessage({
        id: "modify.config",
        defaultMessage: "修改配置",
      }),
      "update.password": intl.formatMessage({
        id: "update.password",
        defaultMessage: "更新密码",
      }),
      "create.backup.storage": intl.formatMessage({
        id: "create.backup.storage",
        defaultMessage: "创建备份存储",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "platform.service.allServices": {},
    "zcenter.service": {},
    "disaster.recovery.service.deployment": {},
    "alarm.platform.message": {
      "mark.as.readed.single": intl.formatMessage({
        id: "alarm.message.mark.as.confirmed",
        defaultMessage: "确认",
      }),
      "all.mark.read": intl.formatMessage({
        id: "all.markRead",
        defaultMessage: "全部确认",
      }),
      "handle.message": intl.formatMessage({
        id: "handle.message",
        defaultMessage: "设置沉默周期",
      }),
      "recover.alarm": intl.formatMessage({
        id: "recover.alarm",
        defaultMessage: "恢复报警",
      }),
    },
    "third.party.alert": {
      "virtualization.mark.as.readed.single": intl.formatMessage({
        id: "alarm.message.mark.as.confirmed",
        defaultMessage: "确认",
      }),
      "mark.all.as.read": intl.formatMessage({
        id: "mark.all.as.read",
        defaultMessage: "全部确认",
      }),
    },
    "zwatch.alarm.resource": {
      "create.reource.alarm": intl.formatMessage({
        id: "create.resourceAlarm",
        defaultMessage: "创建资源报警器",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      "enable.zsv": intl.formatMessage({
        id: "enable.zsv",
        defaultMessage: "启用",
      }),
      "disable.zsv": intl.formatMessage({
        id: "disable.zsv",
        defaultMessage: "停用",
      }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "edit.zsv": intl.formatMessage({
        id: "virtualization.edit.name.and.description",
        defaultMessage: "编辑名称简介",
      }),
      editConfig: intl.formatMessage({
        id: "editConfig",
        defaultMessage: "修改配置",
      }),
      "add.alarm": intl.formatMessage({
        id: "add.alarm",
        defaultMessage: "添加报警器",
      }),
      "remove.alarm": intl.formatMessage({
        id: "remove.alarm",
        defaultMessage: "移除报警器",
      }),
      "add.endpoint.to.resource.alarm": intl.formatMessage({
        id: "add.endpoint",
        defaultMessage: "添加通知对象",
      }),
      "remove.endpoint.from.resource.alarm": intl.formatMessage({
        id: "remove.endpoint",
        defaultMessage: "移除通知对象",
      }),
      "delete.resource.alarm": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
    },
    "zwatch.alarm.event": {
      editConfig: intl.formatMessage({
        id: "virtualization.modifyConfig",
        defaultMessage: "修改配置",
      }),
      "create.zsv": intl.formatMessage({
        id: "create.zsv",
        defaultMessage: "创建事件报警器",
      }),
      "enable.zsv": intl.formatMessage({
        id: "enable.zsv",
        defaultMessage: "启用",
      }),
      "disable.zsv": intl.formatMessage({
        id: "disable.zsv",
        defaultMessage: "停用",
      }),
      "modifyconfig.zsv": intl.formatMessage({
        id: "modifyconfig.zsv",
        defaultMessage: "修改配置",
      }),
      "add.endpoint.zsv": intl.formatMessage({
        id: "add.endpoint.zsv",
        defaultMessage: "添加通知对象",
      }),
      "remove.endpoint.zsv": intl.formatMessage({
        id: "remove.endpoint.zsv",
        defaultMessage: "移除通知对象",
      }),
      "delete.zsv": intl.formatMessage({
        id: "delete.zsv",
        defaultMessage: "删除",
      }),
    },
    "zwatch.alarm.storage": {
      refetch: intl.formatMessage({ id: "refetch", defaultMessage: "刷新" }),
      "virtualization.enable": intl.formatMessage({
        id: "virtualization.enable",
        defaultMessage: "启用",
      }),
      "virtualization.disable": intl.formatMessage({
        id: "virtualization.disable",
        defaultMessage: "停用",
      }),
      "virtualization.edit.config": intl.formatMessage({
        id: "virtualization.edit.config",
        defaultMessage: "修改配置",
      }),
    },
    "monitor.template": {},
    "zwatch.endpoint": {
      "create.zwatchEndpoint": intl.formatMessage({
        id: "create.zwatchEndpoint",
        defaultMessage: "新建通知对象",
      }),
      enable: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      disable: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "edit.zsv": intl.formatMessage({
        id: "virtualization.edit.name.and.description",
        defaultMessage: "编辑名称和简介",
      }),
      editConfig: intl.formatMessage({
        id: "editConfig",
        defaultMessage: "修改配置",
      }),
      "add.alarm": intl.formatMessage({
        id: "add.alarm",
        defaultMessage: "添加报警器",
      }),
      "remove.alarm": intl.formatMessage({
        id: "remove.alarm",
        defaultMessage: "移除报警器",
      }),
      "remove.endpoint.in.resource.row": intl.formatMessage({
        id: "remove.endpoint",
        defaultMessage: "移除通知对象",
      }),
      "remove.endpoint.in.event.row": intl.formatMessage({
        id: "remove.endpoint",
        defaultMessage: "移除通知对象",
      }),
      "test.message": intl.formatMessage({
        id: "test.message",
        defaultMessage: "测试短信",
      }),
      "send.testMsg": intl.formatMessage({
        id: "send.testMsg",
        defaultMessage: "发送测试消息",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
      "add.in.alarm.resource": intl.formatMessage({
        id: "resource.alarm.add.zwatchEndpoint",
        defaultMessage: "资源报警器添加接收端",
      }),
      "remove.in.alarm.resource": intl.formatMessage({
        id: "resource.alarm.remove.zwatchEndpoint",
        defaultMessage: "资源报警器移除接收端",
      }),
      "add.in.alarm.event": intl.formatMessage({
        id: "event.alarm.add.zwatchEndpoint",
        defaultMessage: "事件报警器添加接收端",
      }),
      "remove.in.alarm.event": intl.formatMessage({
        id: "event.alarm.remove.zwatchEndpoint",
        defaultMessage: "事件报警器移除接收端",
      }),
    },
    "operation.log": {
      cancelTask: intl.formatMessage({
        id: "cancel.task",
        defaultMessage: "取消任务",
      }),
      suspend: intl.formatMessage({ id: "pause", defaultMessage: "暂停" }),
      goingOn: intl.formatMessage({ id: "going.on", defaultMessage: "继续" }),
    },
    "migrate.log": {},
    "scheduling.task": {},
    auditing: {},
    "log.collect": {
      "collect.log": intl.formatMessage({
        id: "collect.log",
        defaultMessage: "收集日志",
      }),
      "delete.all.log": intl.formatMessage({
        id: "delete.all.log",
        defaultMessage: "删除所有日志",
      }),
      download: intl.formatMessage({ id: "download", defaultMessage: "下载" }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    tag: {
      "virtualization.create.tag": intl.formatMessage({
        id: "virtualization.create.tag",
        defaultMessage: "创建标签",
      }),
      "virtualization.bind.resource": intl.formatMessage({
        id: "virtualization.bind.resource",
        defaultMessage: "绑定资源",
      }),
      "virtualization.edit.tag": intl.formatMessage({
        id: "virtualization.edit.config",
        defaultMessage: "修改配置",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "resource.attribute.key": {
      create: intl.formatMessage({
        id: "create.resource.attribute.key",
        defaultMessage: "新建自定义属性",
      }),
      edit: intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "add.value": intl.formatMessage({
        id: "add.resource.attribute.value",
        defaultMessage: "添加属性值",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "migration.service": {},
    "zmigrate.resource": {},
    "zmigrate.task": {},
    "script.library": {},
    "xml.hook": {},
    "account.information": {
      "virtualization.new.user": intl.formatMessage({
        id: "virtualization.new.user",
        defaultMessage: "新建用户",
      }),
      enable: intl.formatMessage({ id: "enable.zsv", defaultMessage: "启用" }),
      disabled: intl.formatMessage({
        id: "disabled.zsv",
        defaultMessage: "停用",
      }),
      "virtualization.edit.user.info": intl.formatMessage({
        id: "virtualization.edit.user.info",
        defaultMessage: "编辑用户信息",
      }),
      "modify.config": intl.formatMessage({
        id: "modify.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.edit.password": intl.formatMessage({
        id: "virtualization.edit.password",
        defaultMessage: "修改密码",
      }),
      "change.to.administrator.user": intl.formatMessage({
        id: "change.to.administrator.user",
        defaultMessage: "变更为管理员用户",
      }),
      "bind.role": intl.formatMessage({
        id: "bind.role",
        defaultMessage: "绑定角色",
      }),
      "join.user.group": intl.formatMessage({
        id: "join.user.group",
        defaultMessage: "加入用户组",
      }),
      "share.resource": intl.formatMessage({
        id: "share.resource",
        defaultMessage: "共享资源",
      }),
      "add.user": intl.formatMessage({
        id: "add.user",
        defaultMessage: "添加用户",
      }),
      "remove.user": intl.formatMessage({
        id: "remove.user",
        defaultMessage: "移除用户",
      }),
      shared: intl.formatMessage({ id: "shared", defaultMessage: "共享" }),
      recall: intl.formatMessage({ id: "recall", defaultMessage: "召回" }),
      "virtualization.delete": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
    },
    "zsv.user.group": {
      "create.user.group": intl.formatMessage({
        id: "create.user.group",
        defaultMessage: "新建用户组",
      }),
      "add.user": intl.formatMessage({
        id: "add.user",
        defaultMessage: "添加用户",
      }),
      "bind.role": intl.formatMessage({
        id: "bind.role",
        defaultMessage: "绑定角色",
      }),
      "virtualization.sharedResource": intl.formatMessage({
        id: "virtualization.sharedResource",
        defaultMessage: "共享资源",
      }),
      "modifyconfig.zsv": intl.formatMessage({
        id: "modifyconfig.zsv",
        defaultMessage: "修改配置",
      }),
      share: intl.formatMessage({ id: "share", defaultMessage: "共享" }),
      recall: intl.formatMessage({ id: "recall", defaultMessage: "召回" }),
      "join.userGroup": intl.formatMessage({
        id: "virtualization.join.user.group",
        defaultMessage: "加入用户组",
      }),
      "remove.from.user.group": intl.formatMessage({
        id: "remove.from.user.group",
        defaultMessage: "从用户组移除",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "virtualization.delete",
        defaultMessage: "删除",
      }),
    },
    "zsv.role": {
      "create.role": intl.formatMessage({
        id: "create.role",
        defaultMessage: "新建角色",
      }),
      "virtualization.edit.config": intl.formatMessage({
        id: "virtualization.edit.config",
        defaultMessage: "修改配置",
      }),
      "clone.role": intl.formatMessage({
        id: "clone.role",
        defaultMessage: "克隆角色",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "virtualization.delete",
        defaultMessage: "删除",
      }),
    },
    "account.third.party.auth": {
      sync: intl.formatMessage({ id: "sync", defaultMessage: "同步" }),
      testConnect: intl.formatMessage({
        id: "test.connect",
        defaultMessage: "测试连接",
      }),
      "virtualization.edit.name.and.description": intl.formatMessage({
        id: "edit.name.and.description",
        defaultMessage: "编辑名称简介",
      }),
      "virtualization.edit.config": intl.formatMessage({
        id: "virtualization.edit.config",
        defaultMessage: "修改配置",
      }),
      "virtualization.edit.info": intl.formatMessage({
        id: "edit.config.info",
        defaultMessage: "修改配置信息",
      }),
      "modify.rulesMapping": intl.formatMessage({
        id: "modify.rulesMapping",
        defaultMessage: "修改映射规则",
      }),
      "virtualization.delete": intl.formatMessage({
        id: "delete",
        defaultMessage: "删除",
      }),
      "virtualization.create": intl.formatMessage({
        id: "create",
        defaultMessage: "创建",
      }),
    },
    "access.control.rule": {
      "virtualization.add.accessControlRule": intl.formatMessage({
        id: "virtualization.add.accessControlRule",
        defaultMessage: "添加IP黑白名单",
      }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "modify.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "https.certificate": {
      "virtualization.import.certification": intl.formatMessage({
        id: "virtualization.import.certification",
        defaultMessage: "导入新证书",
      }),
      "virtualization.restore.default": intl.formatMessage({
        id: "virtualization.restore.http",
        defaultMessage: "切换为HTTP",
      }),
      "virtualization.import.certification.http": intl.formatMessage({
        id: "virtualization.import.certification.http",
        defaultMessage: "导入证书",
      }),
    },
    "login.policy": {},
    "accesskey.management.local": {
      create: intl.formatMessage({
        id: "generate.accesskey",
        defaultMessage: "生成AccessKey",
      }),
      start: intl.formatMessage({ id: "enbale", defaultMessage: "启用" }),
      stop: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "console.proxy": {},
    snmp: {
      "edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "download.mib.file": intl.formatMessage({
        id: "download.mib.file",
        defaultMessage: "下载MIB文件",
      }),
      disable: intl.formatMessage({ id: "disabled", defaultMessage: "停用" }),
    },
    "time.server": {
      "edit.config": intl.formatMessage({
        id: "edit.config",
        defaultMessage: "修改配置",
      }),
      "ntp.sync.time": intl.formatMessage({
        id: "ntp.sync.time",
        defaultMessage: "同步时间",
      }),
    },
    "log.server": {
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      "create.logServer": intl.formatMessage({
        id: "add.logServer",
        defaultMessage: "添加日志服务器",
      }),
      test: intl.formatMessage({
        id: "test.connect",
        defaultMessage: "测试连接",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    telemetry: {
      edit: intl.formatMessage({
        id: "telemetry.action.edit.name",
        defaultMessage: "Join/Leave the Experience Improvement Program",
      }),
    },
    "email.server": {
      "create.emailServerSetting": intl.formatMessage({
        id: "add.emailServer",
        defaultMessage: "添加邮箱服务器",
      }),
      start: intl.formatMessage({ id: "enable", defaultMessage: "启用" }),
      stop: intl.formatMessage({ id: "disable", defaultMessage: "停用" }),
      edit: intl.formatMessage({ id: "edit", defaultMessage: "编辑" }),
      validate: intl.formatMessage({ id: "test", defaultMessage: "测试" }),
      changeOwner: intl.formatMessage({
        id: "change.owner",
        defaultMessage: "更改所有者",
      }),
      "set.share.mode": intl.formatMessage({
        id: "set.share.mode",
        defaultMessage: "设置共享模式",
      }),
      delete: intl.formatMessage({ id: "delete", defaultMessage: "删除" }),
    },
    "system.parameter": {},
    "license.management": {},
  };

  const subActionConfig: any = {
    "primary.storage": {
      "ceph.mon": {
        name: intl.formatMessage({ id: "ceph.mon", defaultMessage: "***" }),
        keys: [
          "primary.storage.add.ceph.mon",
          "primary.storage.modify.ssh.username",
          "primary.storage.modify.ssh.password",
          "primary.storage.modify.ssh.port",
          "primary.storage.modify.mon.port",
          "primary.storage.delete.ceph.mon",
        ],
      },
      trash: {
        name: intl.formatMessage({ id: "trash", defaultMessage: "***" }),
        keys: ["primary.storage.cleanup"],
      },
    },
    "backup.storage": {
      "ceph.mon": {
        name: intl.formatMessage({ id: "ceph.mon", defaultMessage: "***" }),
        keys: [
          "backup.storage.add.ceph.mon",
          "backup.storage.modify.ssh.username",
          "backup.storage.modify.ssh.password",
          "backup.storage.modify.ssh.port",
          "backup.storage.modify.mon.port",
          "backup.storage.delete.ceph.mon",
        ],
      },
      trash: {
        name: intl.formatMessage({ id: "trash", defaultMessage: "***" }),
        keys: ["backup.storage.cleanup"],
      },
    },
    cluster: {},
    host: {
      "gpu.device": {
        name: intl.formatMessage({ id: "gpu.device", defaultMessage: "***" }),
        keys: [
          "host.gpu.enable",
          "host.gpu.disable",
          "host.gpu.set.share.type",
          "host.gpu.generate",
          "host.gpu.ungenerate",
        ],
      },
      "pci.device": {
        name: intl.formatMessage({ id: "pci.device", defaultMessage: "***" }),
        keys: ["virtualization.toggle.passthrough"],
      },
      "physical.nic": {
        name: intl.formatMessage({ id: "physical.nic", defaultMessage: "***" }),
        keys: [
          "edit.physicalNic",
          "edit.ip.address",
          "host.phynic.sriov.generate",
          "host.phynic.sriov.ungenerate",
          "edit.lldpMode",
          "batche.modify.lldpMode",
          "modify.lldpMode",
          "config.sriov",
        ],
      },
      "storage.adapter": {
        name: intl.formatMessage({
          id: "storage.adapter",
          defaultMessage: "***",
        }),
        keys: ["virtualization.edit"],
      },
      usb: {
        name: intl.formatMessage({ id: "usb", defaultMessage: "***" }),
        keys: [
          "host.usb.rename",
          "host.usb.start",
          "host.usb.stop",
          "set.shareType",
          "host.usb.attach.vm",
          "host.usb.detach.vm",
        ],
      },
      "vgpu.device": {
        name: intl.formatMessage({ id: "vgpu.device", defaultMessage: "***" }),
        keys: [
          "host.vgpu.enable",
          "host.vgpu.disable",
          "host.vgpu.set.share.type",
        ],
      },
    },
    vm: {
      "vm.nic": {
        name: intl.formatMessage({ id: "vm.nic", defaultMessage: "***" }),
        keys: [
          "enable.nic.in.vm",
          "disable.nic.in.vm",
          "attach.nic.in.vm",
          "set.default.network",
          "set.nic.type",
          "set.mac",
          "set.ip",
          "sync.config",
          "set.nic.drive.type",
          "set.qos",
          "vmNic.set.securityGroup",
          "detach.nic.in.vm",
          "vm.nic.bind.eip",
          "vm.nic.unbind.eip",
        ],
      },
    },
    "flat.network": {
      "l2.network": {
        name: intl.formatMessage({ id: "l2.network", defaultMessage: "***" }),
        keys: ["virtualization.create.l3network"],
      },
    },
    bond: {
      "physical.nic": {
        name: intl.formatMessage({ id: "physical.nic", defaultMessage: "***" }),
        keys: ["add.physical.nic", "remove.physical.nic"],
      },
    },
    zone: {
      "root.node": {
        name: intl.formatMessage({ id: "root.node", defaultMessage: "***" }),
        keys: ["create"],
      },
    },
    "database.backup": {
      "scheduler.job.history": {
        name: intl.formatMessage({
          id: "scheduler.job.history",
          defaultMessage: "***",
        }),
        keys: ["database.backup.history.detail"],
      },
    },
    "snapshot.strategy": {
      vm: {
        name: intl.formatMessage({ id: "vm", defaultMessage: "***" }),
        keys: [
          "virtualization.snapshotStrategy.attachVm",
          "virtualization.snapshotStrategy.detachVm",
        ],
      },
    },
    "vpc.vrouter": {
      "vm.nic": {
        name: intl.formatMessage({ id: "vm.nic", defaultMessage: "***" }),
        keys: [
          "create.vpc.network",
          "vpcrouter.enable.nic",
          "vpcrouter.disable.nic",
          "attach.to.vpcrouter",
          "detach.from.vpcrouter",
          "set.qos.in.router",
          "delete.vpc.network",
        ],
      },
    },
    "baremetal2.instance": {
      "vm.nic": {
        name: intl.formatMessage({ id: "vm.nic", defaultMessage: "***" }),
        keys: [],
      },
    },
    "security.group": {
      "vm.nic": {
        name: intl.formatMessage({ id: "vm.nic", defaultMessage: "***" }),
        keys: ["bind.nic", "unbind.nic"],
      },
    },
    l2network: {
      zone: {
        name: intl.formatMessage({ id: "zone", defaultMessage: "***" }),
        keys: ["virtualization.create.l2network"],
      },
    },
  };

  return {
    actionConfig,
    subActionConfig,
  };
}

export default getActionAuth;
