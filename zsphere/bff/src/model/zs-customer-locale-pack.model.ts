import type { InferAttributes, InferCreationAttributes } from 'sequelize'
import { Column, DataType, Model, Table } from 'sequelize-typescript'

@Table({ tableName: 'zs_customer_locale_pack', timestamps: false })
export class ZsCustomerLocalePack extends Model<
  InferAttributes<ZsCustomerLocalePack>,
  InferCreationAttributes<ZsCustomerLocalePack>
> {
  @Column({ type: DataType.STRING(16), primaryKey: true, allowNull: false })
  declare locale: string

  @Column({ type: DataType.CHAR(36), allowNull: false })
  declare revision: string

  @Column({ type: DataType.CHAR(64), field: 'template_revision', allowNull: false })
  declare templateRevision: string

  @Column({ type: DataType.BLOB('medium'), allowNull: false })
  declare overrides: Buffer

  @Column({ type: DataType.STRING(32), field: 'updated_by', allowNull: false })
  declare updatedBy: string

  @Column({ type: DataType.DATE(3), field: 'updated_at', allowNull: false })
  declare updatedAt: Date
}
