import React from "react";
import styles from "./BoardMembersModal.module.css";
import type { BoardMember, User } from "./types";

interface BoardMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardMembers: BoardMember[];
  currentUser: User | null;
  canManageMembers: boolean;
  onChangeRole: (memberUserId: string, newRole: string) => void;
  onRemoveMember: (memberUserId: string) => void;
  onInviteMember: (email: string, role: string) => void;
  inviteError: string;
  isInviting: boolean;
  inviteEmail: string;
  setInviteEmail: (email: string) => void;
  inviteRole: string;
  setInviteRole: (role: string) => void;
  pendingInvitations: { id: string; email: string; role: string }[];
  onRevokeInvitation: (invitationId: string) => void;
  availableUsers: User[]; // New prop for connected users
}

const BoardMembersModal: React.FC<BoardMembersModalProps> = ({
  isOpen,
  onClose,
  boardMembers,
  currentUser,
  canManageMembers,
  onChangeRole,
  onRemoveMember,
  onInviteMember,
  inviteError,
  isInviting,
  inviteEmail,
  setInviteEmail,
  inviteRole,
  setInviteRole,
  pendingInvitations,
  onRevokeInvitation,
  availableUsers, // Destructure new prop
}) => {
  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h3>Board Members</h3>
          <button onClick={onClose} className={styles.closeButton}>
            &times;
          </button>
        </div>
        <div className={styles.modalBody}>
          <div className={styles.memberList}>
            {boardMembers.map((member) => (
              <div key={member.userId.id} className={styles.memberItem}>
                <img
                  src={member.userId.avatarUrl || "/default-avatar.svg"}
                  alt={member.userId.name}
                  className={styles.memberAvatar}
                />
                <div className={styles.memberInfo}>
                  <div className={styles.memberName}>{member.userId.name}</div>
                  <div className={styles.memberEmail}>
                    {member.userId.email}
                  </div>
                </div>
                <div className={styles.memberRole}>
                  {canManageMembers && member.role !== "owner" ? (
                    <select
                      value={member.role}
                      onChange={(e) =>
                        onChangeRole(member.userId.id, e.target.value)
                      }
                      className={styles.roleSelect}
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  ) : (
                    <span className={styles.staticRole}>{member.role}</span>
                  )}
                </div>
                {canManageMembers && member.role !== "owner" && (
                  <button
                    onClick={() => onRemoveMember(member.userId.id)}
                    className={styles.removeButton}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          {canManageMembers && (
            <div className={styles.inviteSection}>
              <h4>Invite New Member by Email</h4>
              <div className={styles.inviteInputGroup}>
                <input
                  type="email"
                  placeholder="Enter email to invite"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className={styles.inviteInput}
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className={styles.roleSelect}
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button
                  onClick={() => onInviteMember(inviteEmail, inviteRole)}
                  className={styles.inviteButton}
                  disabled={isInviting}
                >
                  {isInviting ? "Sending..." : "Send Invite"}
                </button>
              </div>
              {inviteError && (
                <p className={styles.inviteError}>{inviteError}</p>
              )}

              {availableUsers.length > 0 && (
                <div className={styles.availableUsers}>
                  <h4>Invite from Connected Users</h4>
                  {availableUsers.map((user) => (
                    <div key={user.id} className={styles.availableUserItem}>
                      <img
                        src={user.avatarUrl || "/default-avatar.svg"}
                        alt={user.name}
                        className={styles.memberAvatar}
                      />
                      <div className={styles.memberInfo}>
                        <div className={styles.memberName}>{user.name}</div>
                        <div className={styles.memberEmail}>{user.email}</div>
                      </div>
                      <select
                        value={inviteRole} // Use inviteRole state for selection
                        onChange={(e) => setInviteRole(e.target.value)}
                        className={styles.roleSelect}
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        onClick={() => onInviteMember(user.email, inviteRole)}
                        className={styles.inviteButton}
                        disabled={isInviting}
                      >
                        Invite
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {pendingInvitations.length > 0 && (
                <div className={styles.pendingInvitations}>
                  <h4>Pending Invitations</h4>
                  {pendingInvitations.map((invite) => (
                    <div key={invite.id} className={styles.pendingInviteItem}>
                      <span>
                        {invite.email} ({invite.role})
                      </span>
                      <button
                        onClick={() => onRevokeInvitation(invite.id)}
                        className={styles.revokeButton}
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className={styles.modalFooter}>
          <button onClick={onClose} className={styles.closeButton}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default BoardMembersModal;
