import { OrganizationRole } from "@repo/database";
type InvitationEmailParams = {
    toEmail: string;
    organizationName: string;
    role: OrganizationRole;
    inviteLink: string;
    expiresAt: Date;
};
export declare function sendInvitationEmail({ toEmail, organizationName, role, inviteLink, expiresAt, }: InvitationEmailParams): Promise<void>;
export {};
//# sourceMappingURL=email.d.ts.map