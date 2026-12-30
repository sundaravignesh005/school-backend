import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { Role, ROLES } from '../modules/users/schemas/role.schema';
import { User } from '../modules/users/schemas/user.schema';

@Injectable()
export class SeedService {
  constructor(
    @InjectModel(Role.name) private roleModel: Model<Role>,
    @InjectModel(User.name) private userModel: Model<User>,
  ) {}

  async seedRoles() {
    const roles = [
      {
        name: ROLES.SUPER_ADMIN,
        description: 'System administrator with full access',
        permissions: ['*'],
      },
      {
        name: ROLES.PRINCIPAL,
        description: 'School principal',
        permissions: ['approvals:*', 'reports:*', 'students:read'],
      },
      {
        name: ROLES.TEACHER,
        description: 'Teaching staff',
        permissions: ['attendance:*', 'homework:*', 'marks:create'],
      },
      {
        name: ROLES.FRONT_OFFICE,
        description: 'Front office staff',
        permissions: ['enquiries:*', 'applications:*', 'students:create'],
      },
      {
        name: ROLES.ACCOUNTS,
        description: 'Accounts staff',
        permissions: ['fees:*', 'payments:*', 'receipts:*'],
      },
      {
        name: ROLES.EXAM_CELL,
        description: 'Examination staff',
        permissions: ['exams:*', 'marks:*', 'report-cards:*'],
      },
      {
        name: ROLES.PARENT,
        description: 'Parent/Guardian',
        permissions: ['own-children:read'],
      },
      {
        name: ROLES.STUDENT,
        description: 'Student',
        permissions: ['self:read'],
      },
    ];

    for (const role of roles) {
      const exists = await this.roleModel.findOne({ name: role.name });
      if (!exists) {
        await this.roleModel.create(role);
        console.log(`✅ Created role: ${role.name}`);
      }
    }
  }

  async seedUsers() {
    const roles = await this.roleModel.find();
    const roleMap = new Map(roles.map((r: any) => [r.name, r._id]));

    const users = [
      {
        email: 'admin@schoolerp.com',
        password: 'Admin@123',
        firstName: 'Super',
        lastName: 'Admin',
        roleName: ROLES.SUPER_ADMIN,
      },
      {
        email: 'principal@schoolerp.com',
        password: 'Principal@123',
        firstName: 'John',
        lastName: 'Principal',
        roleName: ROLES.PRINCIPAL,
      },
      {
        email: 'teacher@schoolerp.com',
        password: 'Teacher@123',
        firstName: 'Mary',
        lastName: 'Teacher',
        roleName: ROLES.TEACHER,
      },
      {
        email: 'frontoffice@schoolerp.com',
        password: 'Office@123',
        firstName: 'Jane',
        lastName: 'Front Office',
        roleName: ROLES.FRONT_OFFICE,
      },
      {
        email: 'accounts@schoolerp.com',
        password: 'Accounts@123',
        firstName: 'Robert',
        lastName: 'Accounts',
        roleName: ROLES.ACCOUNTS,
      },
      {
        email: 'examcell@schoolerp.com',
        password: 'Exam@123',
        firstName: 'Sarah',
        lastName: 'Exam Cell',
        roleName: ROLES.EXAM_CELL,
      },
      {
        email: 'parent@schoolerp.com',
        password: 'Parent@123',
        firstName: 'Parent',
        lastName: 'Demo',
        roleName: ROLES.PARENT,
      },
    ];

    for (const userData of users) {
      const exists = await this.userModel.findOne({ email: userData.email });
      if (!exists) {
        const passwordHash = await bcrypt.hash(userData.password, 12);
        await this.userModel.create({
          email: userData.email,
          passwordHash,
          firstName: userData.firstName,
          lastName: userData.lastName,
          roleId: roleMap.get(userData.roleName),
          isActive: true,
        });
        console.log(`✅ Created user: ${userData.email} (${userData.roleName})`);
      }
    }
  }

  async run() {
    console.log('🌱 Starting database seed...');
    await this.seedRoles();
    await this.seedUsers();
    console.log('✅ Seed completed!');
  }
}
