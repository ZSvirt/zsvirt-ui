import { Injectable } from '@nestjs/common'

import { UploadPackageLongJobService } from '@/common/upload-package/upload-package-long-job.service'

@Injectable()
export default class LongJobExtend extends UploadPackageLongJobService {}
