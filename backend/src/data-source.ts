import { DataSource } from 'typeorm'
import { databaseConfig } from './config'

const config = databaseConfig()

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: config.url,
  entities: [__dirname + '/**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: false,
})
