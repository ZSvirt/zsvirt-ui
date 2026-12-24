export const systemAlarmUuidList = [
  // resource
  "00dbd80dbac0494d8f351bfb640a4d11", // VM Average CPU Utilization (Advanced Monitoring)
  "00d550dd83e14bbdaf111ae087d34b11", // VM Used Memory Percentage (Advanced Monitoring)
  "65e8f1a4892231b692cc7a881581f3da", // License Expired Alarm
  "5d3bb9d271a349b283893317f531f723", // ZStack Host Root Disk Used Capacity Alarm
  "b632652cc16044cdb6b4f516ed93a118", // ZStack Data Directory Capacity Alarm
  "66dfdee6fd314aac96ca3779774ad977", // ZStack Primary Storage Available Capacity Alarm
  "ded02f9786444c6296e9bc3efb8eb484", // ZStack Primary Storage Physical Available Capacity Alarm
  "44e6f054a59a451fb1b535accff64fc2", // ZStack Backup Storage Available Capacity Alarm
  "065f9609dce141bb952c80f729f58af4", // Database fencer IP not reachable event Alarm
  "712c3dec6aa94ed2b3bcd32192c22f69", // Database synchronization event Alarm
  "00d78ee6b5914dee9d6ac82b37207711", // Host Memory Used Capacity Per Host alarm
  "00d9435038505e5f90af167cfacbf611", // Host Cpu Average Used Utilization Alarm
  "00d2283b2f7e568a88258c413f5eee11", // Host Memory Used Capacity alarm
  "00d78dac81854d86a056fae8d0913711", // VM Cpu Average Used Utilization Alarm
  "00d781a5db9542e2b0c6ddd62e0c4811", // VM Memory Used Capacity alarm
  "10908b6b7b8741139a5efc2b1d461a16", // Host cpu temperature alarm
  "a3905b37d5e8477dbe0fb75a30b8f21c", // Host SSD life left alarm
  "00da493006cb4668a46c09f9d4914c11", // Host SSD temperature alarm
  "37e5bdfa2eaf49538931113ddaecf927", // Host physical fan status abnormal event alarm
  "a678a66daed24779b5ef2166aaedc07b", // Host Physical Power Supply Status Abnormal
  "00df1327d49e4631a21f4467aa729c11", // Host Physical Gpu Temperature Alarm
  "4123f054a59a451fb1b535accff61232", // Disaster Recovery Storage Used Capacity In Percent
  // event
  "00d0eaaeb12d40879c81cd207b83bc11", // Host Physical Gpu Remove Triggered
  "00d36da503ec34a8890ffa1e99f12621", // Default Key Provider Service Unavailable
  "00da6f71c8d24e3b89ab1c2d3e4f5601", // Default Key Provider Service Recovered
  "00d2ba80369b4c0c8bf7642be7b79811", // Resource Associated Key Provider Service Unavailable
  "00dacda938cd42a8890ff30d35f7ec11", // Resource Associated Key Provider Service Recovered
  "00d5ac44ee064928ac2258258bb4da11", // Key Provider Certificate Expiring
  "00dc9f93e0a54e38ac4f5a7b8d903111", // Key Provider Certificate Recovered
  "00d1218c839442d69c08eb54ba2c5b11", // Migrate VM failed with host maintain event alarm
  "00d2b5ffc6d54371b9d31ef513447411", // Host unknown vm detected event alarm
  "00d4a85f56394800aa9bdfbf555e0911", // Fault mount point on host event alarm
  "00dcba3fa80c4f65815c9da4aa880f11", // ImageStore Mount Path Fault
  "00d633549c444c99be4890f096ce8e11", // Host Physical V-Gpu Status Abnormal
  "00d6f58ce9b34437bd0ee1ba4c27c511", // VM State InShutdown event alarm
  "00db0c53c1e24b8c870ab01367478c11", // Host Hba Port State Abnormal
  "00db238e7f9240ffadc7f8420e905e11", // Host Lun Multipath State Abnormal
  "00db9a8e7f9240ffadc7f8420e905e11", // PrimaryStorage Lun Multipath State Abnormal
  "00dca06aa8bb16998d10c255e4c9ab11", // ZStack ClusterQemuVersionMismatch Alram
  "00dd2d1d987f4dc79e98b052126af611", // Primary storage host disconnect event alarm
  "00dd520eb0dc4c828b95c3cd6b01fb11", // Host Physical Gpu Status Abnormal
  "00dded12d01f464599abc47e5d9c8f11", // Host Physical Raid Status Abnormal
  "00ddf8d0949a4618a08693a2977e1211", // VM HaStart event alarm
  "03c7c6a8ab4f492bbe06c8b03ba25f27", // Host physical memory status abnormal event alarm
  "10d9c4e69fc2456bb8c6c6d456bb5038", // Management node join event Alarm
  "1a7a3eb433904df89f5c42a1fa4e0716", // Host connected event alarm
  "226da68a97b94b7f9f918f8ac7138873", // Host physical disk removed event alarm
  "258ac24eba3443dea73cbcb7758e6759", // Host physical memory ecc error event alarm
  "3123bdfa2eaf42538931113ddaec1237", // Job Failed
  "4a3494bcdbac4eaab9e9e56e27d74a2a", // VM internal ip duplicate alarm
  "4a3cb114b10d41e19545ab693222c134", // Host disconnect event alarm
  "4b04f06e4ba24231ad67bd6f06093ba2", // Host physical disk status abnormal event alarm
  "4c230269620e4e739ebc5ab2a6b0f0a4", // Host physical disk inserted event alarm
  "51235763fed244c39b4642bef6c51239", // Disaster Recovery Storage Connected
  "520f554bd20142ff9d8be195f3bdf1a4", // VM Internal Ip Range Conflict
  "55365763fed244c39b4642bef6c5daf9", // Backup storage connection event Alarm
  "5e75230bd2ea4f47abf6ff92fa816a20", // Primary Storage Disconnected
  "8186fbbeab1d449b93e7be78d6045c7f", // Host physical cpu status abnormal event alarm
  "829d96de006043c3b34202861ca82078", // ZStack HostHardwareChanged event alarm
  "8eca1096feb34419913087d2b281ecec", // Management Node Left
  "9123c802604e4852bd84716f66cf1233", // Disaster Recovery Storage Disconnected
  "98536fa94e3f4481a38331a989132b7c", // VM internal ip changed alarm
  "98f9c802604e4852bd84716f66cf4f73", // Backup Storage Disconnected
  "9a593ad138bf44138b72e0f0dd989f27", // ZStack host netlink status down
  "a391bb01fd954ed3b6c0569ecc7b5764", // VmCrash
  "d1d122f95c194c958ba1be4a3568ebd0", // ZStack host netlink status up
  "eccfc93109cd4c71b56a2612d84a2773", // Abnormal running vm state change event alarm
  "f56795b8c34b452f84bcf25cb89bded2", // Primary storage connection event Alarm
  "00db92f075384d6385303950a3cf5811", // Host Process Physical Memory Usage Abnormal
];
