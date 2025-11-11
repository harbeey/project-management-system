import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom"; // Import useParams
import styles from "./Profile.module.css";
import {
  FaArrowLeft,
  FaUser,
  FaCrown,
  FaLink,
  FaKey,
  FaRedo,
} from "react-icons/fa";
import { globalActivityTracker } from "./globalActivityTracker";
import ConfirmationModal from "./ConfirmationModal"; // Import the ConfirmationModal
import ChatWindow from "./ChatWindow"; // Import ChatWindow
import type { User } from "./types"; // Import User type

interface UserConnection {
  _id: string; // The ID of the connection subdocument
  user: User; // Populated user object of the connected person
  status: "pending" | "accepted" | "declined";
  createdAt: string;
}

interface PendingInvitation {
  _id: string;
  recipientEmail: string;
  sender: User; // Populated sender user object
  team?: {
    _id: string;
    name: string;
    description: string;
  };
  inviteType: "connection" | "workspace";
  status: "pending";
  token: string;
  expiresAt: string;
}

interface ProfileProps {
  currentUser: User | null;
  onUpdateUser: (user: User) => void;
}

const Profile: React.FC<ProfileProps> = ({ currentUser, onUpdateUser }) => {
  const navigate = useNavigate();
  const { userId: profileUserId } = useParams<{ userId: string }>(); // Get userId from URL
  const [user, setUser] = useState<User | null>(currentUser);
  const [viewedUser, setViewedUser] = useState<User | null>(null); // State for the user being viewed
  const [userConnections, setUserConnections] = useState<UserConnection[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<
    PendingInvitation[]
  >([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [showAddConnection, setShowAddConnection] = useState(false);
  const [searchEmail, setSearchEmail] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [originalImageForCrop, setOriginalImageForCrop] = useState<
    string | null
  >(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropData, setCropData] = useState({
    x: 0,
    y: 0,
    width: 200,
    height: 200,
  });
  const [imageDimensions, setImageDimensions] = useState({
    width: 0,
    height: 0,
  });
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [zoom, setZoom] = useState(100);
  const [aspectRatio, setAspectRatio] = useState<
    "square" | "circle" | "rectangle"
  >("square");
  const [isCropDragging, setIsCropDragging] = useState(false);
  const [isCropResizing, setIsCropResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [initialCropData, setInitialCropData] = useState({
    ...cropData,
  });

  const [activeFilter, setActiveFilter] = useState<string>("none");
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // State for name change confirmation modal
  const [showNameConfirmModal, setShowNameConfirmModal] = useState(false);
  const [pendingNameChange, setPendingNameChange] = useState<string | null>(
    null
  );
  const [originalName, setOriginalName] = useState(currentUser?.name ?? ""); // Use nullish coalescing for default empty string
  const [showChatWindow, setShowChatWindow] = useState(false);
  const [chatRecipient, setChatRecipient] = useState<User | null>(null);

  const isViewingOwnProfile =
    !profileUserId || profileUserId === currentUser?.id;
  const displayUser = isViewingOwnProfile ? user : viewedUser;

  async function authFetch(input: RequestInfo | URL, init?: RequestInit) {
    const token = localStorage.getItem("authToken");
    const headers = new Headers(init?.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    // Do not set content-type for FormData, the browser will do it with the correct boundary
    if (!(init?.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }

    let url = input;
    if (typeof input === "string" && input.startsWith("/api")) {
      url = `${import.meta.env.VITE_API_BASE_URL}${input}`;
    }

    const res = await fetch(url, { ...init, headers });
    return res;
  }

  const loadUserConnections = useCallback(async () => {
    try {
      const res = await authFetch("/api/users/connections"); // This route needs to be created/modified
      const data = await res.json();
      if (res.ok) {
        setUserConnections(data || []);
        console.log("Loaded user connections:", data);
      }
    } catch (e: unknown) {
      console.log("Failed to load user connections:", e);
    }
  }, []);

  const loadPendingInvitations = useCallback(async () => {
    try {
      const res = await authFetch("/api/invitations/pending");
      const data = await res.json();
      if (res.ok) {
        setPendingInvitations(data || []);
        console.log("Loaded pending invitations:", data);
      }
    } catch (e: unknown) {
      console.log("Failed to load pending invitations:", e);
    }
  }, []);

  const loadAllUsers = useCallback(async () => {
    try {
      const res = await authFetch("/api/users");
      const data = await res.json();
      if (res.ok) {
        // Map _id to id for consistency with frontend User type
        setAllUsers((data || []).map((u: any) => ({ ...u, id: u._id })));
        console.log("Loaded all users:", data);
      }
    } catch (e: unknown) {
      console.log("Failed to load users:", e);
    }
  }, []);

  // Load user profile, connections, and pending invitations
  useEffect(() => {
    if (isViewingOwnProfile) {
      setUser(currentUser);
      if (currentUser) {
        loadUserConnections();
        loadPendingInvitations();
        loadAllUsers();
        setOriginalName(currentUser.name ?? "");
      }
    } else {
      // Fetch the profile of the user being viewed
      const fetchViewedUser = async () => {
        setLoading(true);
        try {
          const res = await authFetch(`/api/users/${profileUserId}`); // Assuming a route to fetch a specific user by ID
          const data = await res.json();
          if (res.ok) {
            // Map _id to id for consistency with frontend User type
            setViewedUser(data ? { ...data, id: data._id } : null);
            // Also fetch connections for the viewed user if needed, or just show a "Connect" button
            // For now, we'll just show a connect button if not already connected
          } else {
            setError(data?.error || "Failed to fetch user profile.");
          }
        } catch (e) {
          console.error("Error fetching viewed user:", e);
          setError("Failed to fetch user profile.");
        } finally {
          setLoading(false);
        }
      };
      fetchViewedUser();
    }
  }, [
    currentUser,
    profileUserId,
    isViewingOwnProfile,
    loadAllUsers,
    loadUserConnections,
    loadPendingInvitations,
  ]);

  const handleNameChangeConfirm = async () => {
    if (pendingNameChange && user) {
      await updateProfile({ name: pendingNameChange });
      setOriginalName(pendingNameChange); // Update original name after successful save
    }
    setShowNameConfirmModal(false);
    setPendingNameChange(null);
  };

  const handleNameChangeCancel = () => {
    setShowNameConfirmModal(false);
    setPendingNameChange(null);
    setUser((prev) => (prev ? { ...prev, name: originalName } : null)); // Revert name to original
  };

  async function updateProfile(updates: Partial<User>) {
    try {
      setLoading(true);
      console.log("Updating profile with:", updates);

      const res = await authFetch("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      console.log("Profile update response:", { ok: res.ok, data });

      if (res.ok) {
        onUpdateUser(data.user); // Update parent state
        setProfileSuccess(data.message || "Profile updated successfully!"); // Set success message

        if (data.token) {
          localStorage.setItem("authToken", data.token);
        }

        // Track activity
        const updatedFields = Object.keys(updates).join(", ");
        globalActivityTracker.trackActivity({
          action: `Updated profile: ${updatedFields}`,
          user: user?.email || "Unknown",
          details: `Profile fields updated: ${updatedFields}`,
          type: "profile",
        });

        // Trigger profile update event for other components
        console.log("Dispatching profileUpdated event");
        window.dispatchEvent(new CustomEvent("profileUpdated"));
      } else {
        console.error("Profile update failed:", data);
        setError(data?.error || "Failed to update profile");
        setProfileSuccess(null); // Clear success on error
      }
    } catch (e) {
      console.error("Profile update error:", e);
      setError("Failed to update profile");
      setProfileSuccess(null); // Clear success on error
    } finally {
      setLoading(false);
      // Clear success message after a short delay
      setTimeout(() => setProfileSuccess(null), 3000);
    }
  }

  async function uploadAvatar(formData: FormData) {
    try {
      // setLoading and setIsUploading are set in handleCropConfirm
      setUploadProgress(50); // Simulate progress

      const res = await authFetch("/api/users/me/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        onUpdateUser(data.user); // Update parent state
        setUploadProgress(100);

        globalActivityTracker.trackActivity({
          action: "Updated profile avatar",
          user: user?.email || "Unknown",
          type: "profile",
        });
        window.dispatchEvent(new CustomEvent("profileUpdated"));

        // The backend should return a new token with the updated user info
        if (data.token) {
          localStorage.setItem("authToken", data.token);
        }
      } else {
        // Changed data to data.error
        setError(data?.error || "Failed to upload avatar");
      }
    } catch (e) {
      console.error("Upload avatar error:", e);
      setError("Failed to upload avatar");
    } finally {
      setIsUploading(false);
      handleCropCancel();
    }
  }

  async function sendConnectionRequest(recipientEmail: string) {
    try {
      const res = await authFetch("/api/invitations/send-connection-request", {
        method: "POST",
        body: JSON.stringify({ recipientEmail }),
      });
      const data = await res.json();
      if (res.ok) {
        // No need to reload connections immediately, as it's a pending invitation
        // The recipient will accept it.
        setShowAddConnection(false);
        setSearchEmail("");
        setProfileSuccess(
          data.message || "Connection request sent successfully!"
        );

        // Track activity
        globalActivityTracker.trackActivity({
          action: `Sent connection request to ${recipientEmail}`,
          user: user?.email || "Unknown",
          target: recipientEmail,
          details: `Connection request sent`,
          type: "connection",
        });
      } else {
        setError(data.message || "Failed to send connection request");
      }
    } catch (e) {
      console.error("Send connection request error:", e);
      setError("Failed to send connection request");
    }
  }

  async function acceptInvitation(token: string) {
    try {
      const res = await authFetch("/api/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (res.ok) {
        loadPendingInvitations(); // Reload pending invitations
        loadUserConnections(); // Reload user connections to show the new connection
        setProfileSuccess(data.message || "Connection accepted successfully!");

        // Track activity
        const invitation = pendingInvitations.find(
          (inv) => inv.token === token
        );
        globalActivityTracker.trackActivity({
          action: `Accepted ${invitation?.inviteType} invitation from ${
            invitation?.sender.email || "Unknown User"
          }`,
          user: user?.email || "Unknown",
          target: invitation?.sender.email,
          details: `Invitation accepted`,
          type: "invitation",
        });
      } else {
        setError(data.message || "Failed to accept invitation.");
      }
    } catch (e) {
      console.error("Accept invitation error:", e);
      setError("Failed to accept invitation.");
    }
  }

  async function declineInvitation(invitationId: string) {
    try {
      const res = await authFetch("/api/invitations/decline", {
        method: "POST",
        body: JSON.stringify({ invitationId }),
      });
      const data = await res.json();
      if (res.ok) {
        loadPendingInvitations(); // Reload pending invitations
        setProfileSuccess(data.message || "Invitation declined successfully.");

        // Track activity
        const invitation = pendingInvitations.find(
          (inv) => inv._id === invitationId
        );
        globalActivityTracker.trackActivity({
          action: `Declined ${invitation?.inviteType} invitation from ${
            invitation?.sender.email || "Unknown User"
          }`,
          user: user?.email || "Unknown",
          target: invitation?.sender.email,
          details: `Invitation declined`,
          type: "invitation",
        });
      } else {
        setError(data.message || "Failed to decline invitation.");
      }
    } catch (e) {
      console.error("Decline invitation error:", e);
      setError("Failed to decline invitation.");
    }
  }

  async function removeConnection(connectionId: string) {
    try {
      // This route needs to be created in server/routes/users.js
      const res = await authFetch(`/api/users/connections/${connectionId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        loadUserConnections(); // Reload accepted connections
        setProfileSuccess(data.message || "Connection removed successfully.");

        // Track activity
        const connection = userConnections.find((c) => c._id === connectionId);
        globalActivityTracker.trackActivity({
          action: `Removed connection with ${
            connection?.user.email || "Unknown User"
          }`,
          user: user?.email || "Unknown",
          target: connection?.user.email,
          details: `Connection removed`,
          type: "connection",
        });
      } else {
        setError(data.message || "Failed to remove connection.");
      }
    } catch (e) {
      console.error("Remove connection error:", e);
      setError("Failed to remove connection.");
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters long.");
      return;
    }

    try {
      const res = await authFetch("/api/users/me/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setPasswordSuccess(data.message || "Password changed successfully!");
        setPasswordData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      } else {
        setPasswordError(data?.error || "Failed to change password.");
      }
    } catch (err: unknown) {
      console.error("Password change error:", err); // Log the error for debugging
      setPasswordError("An error occurred. Please try again.");
    }
  }

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setError(
        `File size must be less than 5MB. Your file is ${(
          file.size /
          (1024 * 1024)
        ).toFixed(2)}MB`
      );
      return;
    }

    const validImageTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/svg+xml",
      "image/bmp",
      "image/tiff",
      "image/ico",
    ];

    if (!validImageTypes.includes(file.type.toLowerCase())) {
      setError(
        "Please select a valid image file (JPEG, PNG, GIF, WebP, SVG, BMP, TIFF, ICO)"
      );
      return;
    }

    // Clear any previous errors
    setError(null);
    setSelectedFile(file);

    // Read file and open crop modal
    const reader = new FileReader();
    reader.onload = (e) => {
      const imageUrl = e.target?.result;
      if (typeof imageUrl === "string") {
        setOriginalImageForCrop(imageUrl);
        setShowCropModal(true);
      }
    };
    reader.onerror = () => {
      setError("Failed to read the image file. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = () => {
    if (!originalImageForCrop || !selectedFile) return;

    setIsUploading(true);
    setUploadProgress(10); // Initial progress

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();

    img.onload = () => {
      // Set canvas size based on aspect ratio
      const outputSize = 400; // High-quality output
      canvas.width = outputSize;
      canvas.height =
        aspectRatio === "rectangle" ? outputSize * 0.75 : outputSize;
      if (!ctx) {
        // Check if context is available
        setError("Failed to get canvas context");
        setIsUploading(false);
        return;
      }

      // Calculate the scale factor between displayed image and actual image
      const scaleX = img.naturalWidth / imageDimensions.width;
      const scaleY = img.naturalHeight / imageDimensions.height; // Corrected

      // Convert crop coordinates from display coordinates to actual image coordinates
      const sourceX = cropData.x * scaleX;
      const sourceY = cropData.y * scaleY;
      const sourceWidth = cropData.width * scaleX;
      const sourceHeight = cropData.height * scaleY; // Corrected

      // Apply filters
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;

      // Draw the cropped portion of the image
      ctx.drawImage(
        img,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        canvas.width,
        canvas.height
      );

      // Apply rotation
      if (rotation !== 0) {
        const rotatedCanvas = document.createElement("canvas");
        const rotatedCtx = rotatedCanvas.getContext("2d");

        if (rotatedCtx) {
          // Check if context is available
          rotatedCanvas.width = canvas.width;
          rotatedCanvas.height = canvas.height;

          rotatedCtx.translate(canvas.width / 2, canvas.height / 2);
          rotatedCtx.rotate((rotation * Math.PI) / 180);
          rotatedCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);

          // Copy back to original canvas
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(rotatedCanvas, 0, 0);
        }
      } // Corrected

      // Apply additional filters
      if (activeFilter !== "none") {
        applyFilter(ctx, canvas, activeFilter);
      }

      // Convert canvas to blob and upload
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const formData = new FormData();
            const fileName = selectedFile.name || "avatar.png";
            formData.append("avatar", blob, fileName);
            uploadAvatar(formData);
          } else {
            setError("Failed to process image.");
            setIsUploading(false);
          }
        },
        "image/png",
        0.9
      );
    };

    img.src = originalImageForCrop;
  };

  const handleCropCancel = () => {
    setShowCropModal(false);
    setOriginalImageForCrop(null);
    setSelectedFile(null);
    // Reset customization values
    setRotation(0);
    setBrightness(100);
    setContrast(100);
    setZoom(100);
    handleAspectRatioChange("square");
    setActiveFilter("none");
  };

  // Apply image filters
  const applyFilter = (
    ctx: CanvasRenderingContext2D | null,
    canvas: HTMLCanvasElement | null,
    filter: string
  ) => {
    if (!ctx || !canvas) return;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    switch (filter) {
      case "grayscale":
        for (let i = 0; i < data.length; i += 4) {
          const gray =
            data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          data[i] = gray;
          data[i + 1] = gray;
          data[i + 2] = gray;
        }
        break;
      case "sepia":
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          data[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
          data[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
          data[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
        }
        break;
      case "vintage":
        for (let i = 0; i < data.length; i += 4) {
          data[i] = Math.min(255, data[i] * 1.1);
          data[i + 1] = Math.min(255, data[i + 1] * 1.05);
          data[i + 2] = Math.max(0, data[i + 2] * 0.9);
        }
        break;
      case "cool":
        for (let i = 0; i < data.length; i += 4) {
          data[i] = Math.max(0, data[i] * 0.9);
          data[i + 1] = Math.min(255, data[i + 1] * 1.1);
          data[i + 2] = Math.min(255, data[i + 2] * 1.1);
        }
        break;
      case "warm":
        for (let i = 0; i < data.length; i += 4) {
          data[i] = Math.min(255, data[i] * 1.1);
          data[i + 1] = Math.min(255, data[i + 1] * 1.05);
          data[i + 2] = Math.max(0, data[i + 2] * 0.9);
        }
        break;
    }

    ctx.putImageData(imageData, 0, 0);
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    // Use the image's full resolution for the editor
    const displayWidth = img.naturalWidth;
    const displayHeight = img.naturalHeight;
    setImageDimensions({ width: displayWidth, height: displayHeight });

    let cropSize = Math.min(displayWidth, displayHeight) * 0.6; // 60% of smaller dimension
    let cropWidth = cropSize;
    let cropHeight = cropSize;

    if (aspectRatio === "rectangle") {
      cropSize = Math.min(displayWidth, displayHeight) * 0.8;
      cropWidth = cropSize * 1.5;
      cropHeight = cropSize;
    }

    cropWidth = Math.min(cropWidth, displayWidth);
    cropHeight = Math.min(cropHeight, displayHeight);

    setCropData({
      x: Math.max(0, (displayWidth - cropWidth) / 2),
      y: Math.max(0, (displayHeight - cropHeight) / 2),
      width: cropWidth,
      height: cropHeight,
    });
  };

  const handleAspectRatioChange = (
    newAspectRatio: "square" | "circle" | "rectangle"
  ) => {
    setAspectRatio(newAspectRatio);

    if (imageDimensions.width > 0 && imageDimensions.height > 0) {
      let cropSize =
        Math.min(imageDimensions.width, imageDimensions.height) * 0.6;
      let cropWidth = cropSize;
      let cropHeight = cropSize;

      if (newAspectRatio === "rectangle") {
        cropSize =
          Math.min(imageDimensions.width, imageDimensions.height) * 0.8;
        cropWidth = cropSize * 1.5;
        cropHeight = cropSize;
      }

      cropWidth = Math.min(cropWidth, imageDimensions.width);
      cropHeight = Math.min(cropHeight, imageDimensions.height);

      setCropData((prev) => ({
        x: Math.max(0, Math.min(prev.x, imageDimensions.width - cropWidth)),
        y: Math.max(0, Math.min(prev.y, imageDimensions.height - cropHeight)),
        width: cropWidth,
        height: cropHeight,
      }));
    }
  };

  const handleCropMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isCropDragging || isCropResizing) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setCropData((prev) => ({
      ...prev,
      x: Math.max(
        0,
        Math.min(x - prev.width / 2, imageDimensions.width - prev.width)
      ),
      y: Math.max(
        0,
        Math.min(y - prev.height / 2, imageDimensions.height - prev.height)
      ),
    }));
  };

  const handleCropDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsCropDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setInitialCropData({ ...cropData });

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - dragStart.x;
      const deltaY = e.clientY - dragStart.y;

      const startCropX = initialCropData.x;
      const startCropY = initialCropData.y;

      setCropData((prev) => ({
        ...prev,
        x: Math.max(
          0,
          Math.min(startCropX + deltaX, imageDimensions.width - prev.width)
        ),
        y: Math.max(
          0,
          Math.min(startCropY + deltaY, imageDimensions.height - prev.height)
        ),
      }));
    };

    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      setIsCropDragging(false); // Corrected state update
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const handleCropResize = (
    e: React.MouseEvent<HTMLDivElement>,
    direction: "nw" | "se"
  ) => {
    e.stopPropagation();
    setIsCropResizing(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setInitialCropData({ ...cropData });

    const handleMouseMove = (e: MouseEvent) => {
      const zoomFactor = zoom / 100;
      const deltaX = (e.clientX - dragStart.x) / zoomFactor;
      const deltaY = (e.clientY - dragStart.y) / zoomFactor;

      const startCropData = initialCropData;

      setCropData((prev) => {
        const newData = { ...prev }; // Create a new object

        if (direction === "nw") {
          // Resize from top-left corner
          newData.width = Math.max(50, startCropData.width - deltaX);
          newData.height = Math.max(50, startCropData.height - deltaY);
          newData.x = Math.max(
            0,
            Math.min(
              startCropData.x + deltaX,
              startCropData.x + startCropData.width - 50
            )
          );
          newData.y = Math.max(
            0,
            Math.min(
              startCropData.y + deltaY,
              startCropData.y + startCropData.height - 50
            )
          );
        } else {
          // Resize from bottom-right corner
          newData.width = Math.max(
            50,
            Math.min(
              startCropData.width + deltaX,
              imageDimensions.width - startCropData.x
            )
          );
          newData.height = Math.max(
            50,
            Math.min(
              startCropData.height + deltaY,
              imageDimensions.height - startCropData.y
            )
          );
        }

        return newData;
      });
    };

    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      setIsCropDragging(false);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const filteredUsers = allUsers.filter((u) => {
    const isSelf = u.id === user?.id;
    const isAlreadyConnected = userConnections.some(
      (conn) => conn.user.id === u.id && conn.status === "accepted"
    );
    const hasPendingSentRequest = pendingInvitations.some(
      (inv) =>
        inv.inviteType === "connection" &&
        inv.recipientEmail === u.email &&
        inv.status === "pending"
    );
    const hasPendingReceivedRequest = pendingInvitations.some(
      (inv) =>
        inv.inviteType === "connection" &&
        inv.sender.id === u.id &&
        inv.status === "pending"
    );

    return (
      !isSelf &&
      !isAlreadyConnected &&
      !hasPendingSentRequest &&
      !hasPendingReceivedRequest &&
      (searchEmail === "" ||
        u.email.toLowerCase().includes(searchEmail.toLowerCase()))
    );
  });

  console.log("Filtered users for connection:", filteredUsers); // Debug log

  return (
    <div className={`${styles.profileContainer} ${styles.fadeIn}`}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button onClick={() => navigate(-1)} className={styles.backButton}>
            <FaArrowLeft />
          </button>
          <div className={styles.headerTitle}>
            <h1 className={styles.title}>Profile & Settings</h1>
            <p className={styles.subtitle}>
              Manage your personal information and connections
            </p>
          </div>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}
      {loading && <div className={styles.loading}>Loading profile...</div>}

      {displayUser && (
        <div className={styles.profileLayout}>
          {/* Left Column: Profile Card */}
          <div className={styles.leftColumn}>
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>
                <FaUser style={{ marginRight: "0.5rem" }} /> Profile Information
              </h2>
              {profileSuccess && (
                <div className={styles.success}>{profileSuccess}</div>
              )}
              <div className={styles.profileCard}>
                <div className={styles.avatarSection}>
                  <div className={styles.avatarWrapper}>
                    <img
                      src={displayUser?.avatarUrl || "/default-avatar.svg"}
                      alt="Profile"
                      className={styles.avatar}
                    />
                    {isUploading && (
                      <div className={styles.uploadOverlay}>
                        <div
                          className={styles.progressBar}
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    )}
                  </div>
                  {isViewingOwnProfile && (
                    <label className={styles.avatarUpload}>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        disabled={isUploading}
                        hidden
                      />
                      {isUploading ? "Uploading..." : "Change"}
                    </label>
                  )}
                </div>
                <div className={styles.profileInfo}>
                  <div className={styles.field}>
                    <label>Name</label>
                    {isViewingOwnProfile ? (
                      <input
                        type="text"
                        value={displayUser?.name || ""}
                        onChange={(e) =>
                          setUser((prev) =>
                            prev ? { ...prev, name: e.target.value } : null
                          )
                        }
                        onBlur={(e) => {
                          if (displayUser?.name !== originalName) {
                            setPendingNameChange(e.target.value);
                            setShowNameConfirmModal(true);
                          }
                        }}
                        placeholder="Enter your name"
                        disabled={isUploading} // Disable during avatar upload
                      />
                    ) : (
                      <input
                        type="text"
                        value={displayUser?.name || ""}
                        disabled
                        className={styles.disabled}
                      />
                    )}
                  </div>
                  <div className={styles.field}>
                    <label>Email</label>
                    <input
                      type="email"
                      value={displayUser?.email || ""}
                      disabled
                      className={styles.disabled}
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Role</label>
                    <div className={styles.roleDisplay}>
                      {displayUser?.role === "admin" ? (
                        <>
                          <FaCrown style={{ marginRight: "0.5rem" }} /> Admin
                        </>
                      ) : (
                        <>
                          <FaUser style={{ marginRight: "0.5rem" }} /> User
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {isViewingOwnProfile && (
              /* Password Change Section */
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>
                  <FaKey style={{ marginRight: "0.5rem" }} /> Change Password
                </h2>
                <form
                  onSubmit={handleChangePassword}
                  className={styles.passwordForm}
                >
                  {passwordSuccess && (
                    <div className={styles.success}>{passwordSuccess}</div>
                  )}
                  {passwordError && (
                    <div className={styles.error}>{passwordError}</div>
                  )}
                  <div className={styles.field}>
                    <label>Current Password</label>
                    <input
                      type="password"
                      value={passwordData.currentPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          currentPassword: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className={styles.field}>
                    <label>New Password</label>
                    <input
                      type="password"
                      value={passwordData.newPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          newPassword: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      value={passwordData.confirmPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          confirmPassword: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <button type="submit" className={styles.changePasswordButton}>
                    Update Password
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Right Column: Connections */}
          <div className={styles.rightColumn}>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <FaLink style={{ marginRight: "0.5rem" }} /> Connections
                </h2>
                {isViewingOwnProfile && (
                  <button
                    onClick={() => setShowAddConnection(!showAddConnection)}
                    className={styles.addButton}
                  >
                    {showAddConnection ? "Close" : "+ Add"}
                  </button>
                )}
              </div>

              {isViewingOwnProfile && showAddConnection && (
                <div className={styles.addConnection}>
                  <input
                    type="email"
                    placeholder="Search by email..."
                    value={searchEmail}
                    onChange={(e) => setSearchEmail(e.target.value)}
                    className={styles.searchInput}
                  />
                  <div className={styles.userList}>
                    {filteredUsers.map((u) => (
                      <div key={u.id} className={styles.userItem}>
                        <img
                          src={u.avatarUrl || "/default-avatar.svg"}
                          alt="User"
                          className={styles.userAvatar}
                        />
                        <div className={styles.userInfo}>
                          <div className={styles.userName}>{u.name}</div>
                          <div className={styles.userEmail}>{u.email}</div>
                        </div>
                        <button
                          onClick={() => sendConnectionRequest(u.email)}
                          className={styles.connectButton}
                        >
                          Connect
                        </button>
                      </div>
                    ))}
                    {filteredUsers.length === 0 && searchEmail && (
                      <div className={styles.noResults}>No users found.</div>
                    )}
                  </div>
                </div>
              )}

              <div className={styles.connectionsGrid}>
                {userConnections.length > 0 ? (
                  userConnections.map((conn) => (
                    <div key={conn._id} className={styles.connectionCard}>
                      <img
                        src={conn.user.avatarUrl || "/default-avatar.svg"}
                        alt="User"
                        className={styles.connectionAvatar}
                      />
                      <div className={styles.connectionName}>
                        {conn.user.name}
                      </div>
                      <div className={styles.connectionEmail}>
                        {conn.user.email}
                      </div>
                      <div
                        className={`${styles.connectionStatus} ${
                          styles[conn.status]
                        }`}
                      >
                        {conn.status}
                      </div>
                      <div className={styles.connectionActions}>
                        {conn.status === "accepted" && isViewingOwnProfile && (
                          <>
                            <button
                              onClick={() => {
                                setChatRecipient(conn.user); // Ensure 'id' is the MongoDB _id
                                setShowChatWindow(true);
                              }}
                              className={styles.chatButton}
                            >
                              Chat
                            </button>
                            <button
                              onClick={() => removeConnection(conn._id)}
                              className={styles.removeButton}
                            >
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                      <FaLink />
                    </div>
                    <h3>No Accepted Connections</h3>
                    <p>Connect with other users to collaborate.</p>
                  </div>
                )}
              </div>

              {isViewingOwnProfile && (
                <>
                  {/* Pending Invitations Section */}
                  <div
                    className={styles.sectionHeader}
                    style={{ marginTop: "2rem" }}
                  >
                    <h2 className={styles.sectionTitle}>
                      <FaLink style={{ marginRight: "0.5rem" }} /> Pending
                      Invitations
                    </h2>
                  </div>
                  <div className={styles.connectionsGrid}>
                    {pendingInvitations.length > 0 ? (
                      pendingInvitations.map((inv) => (
                        <div key={inv._id} className={styles.connectionCard}>
                          <img
                            src={inv.sender.avatarUrl || "/default-avatar.svg"}
                            alt="Sender"
                            className={styles.connectionAvatar}
                          />
                          <div className={styles.connectionName}>
                            {inv.sender.name}
                          </div>
                          <div className={styles.connectionEmail}>
                            {inv.sender.email}
                          </div>
                          <div
                            className={`${styles.connectionStatus} ${
                              styles[inv.status]
                            }`}
                          >
                            {inv.inviteType === "connection"
                              ? "Connection Request"
                              : `Workspace Invite (${inv.team?.name})`}
                          </div>
                          <div className={styles.connectionActions}>
                            {inv.inviteType === "connection" && (
                              <>
                                <button
                                  onClick={() => acceptInvitation(inv.token)}
                                  className={styles.acceptButton}
                                >
                                  Accept
                                </button>
                                <button
                                  onClick={() => declineInvitation(inv._id)}
                                  className={styles.declineButton}
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {inv.inviteType === "workspace" && (
                              <>
                                {/* For workspace invites, the accept flow is typically via email link,
                                    but we can add a direct accept here if desired.
                                    For now, only decline is shown directly in profile. */}
                                <button
                                  onClick={() => declineInvitation(inv._id)}
                                  className={styles.declineButton}
                                >
                                  Decline
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className={styles.emptyState}>
                        <div className={styles.emptyIcon}>
                          <FaLink />
                        </div>
                        <h3>No Pending Invitations</h3>
                        <p>
                          You have no pending connection or workspace
                          invitations.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Crop Modal */}
      {showCropModal && originalImageForCrop && (
        <div className={styles.modalOverlay}>
          <div className={styles.cropModalContent}>
            <div className={styles.modalTitleContainer}>
              <h3>Customize Your Avatar</h3>
              <button
                onClick={handleCropCancel}
                className={styles.closeModalButton}
              >
                &times;
              </button>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.editorLayout}>
                {/* Left side: Crop Container and Aspect Ratio */}
                <div className={styles.editorCanvasWrapper}>
                  {/* Aspect Ratio Selection */}
                  <div className={styles.aspectRatioSection}>
                    <h4>Shape</h4>
                    <div className={styles.aspectRatioButtons}>
                      <button
                        className={`${styles.aspectRatioBtn} ${
                          aspectRatio === "square" ? styles.active : ""
                        }`}
                        onClick={() => handleAspectRatioChange("square")}
                      >
                        Square
                      </button>
                      <button
                        className={`${styles.aspectRatioBtn} ${
                          aspectRatio === "circle" ? styles.active : ""
                        }`}
                        onClick={() => handleAspectRatioChange("circle")}
                      >
                        Circle
                      </button>
                      <button
                        className={`${styles.aspectRatioBtn} ${
                          aspectRatio === "rectangle" ? styles.active : ""
                        }`}
                        onClick={() => handleAspectRatioChange("rectangle")}
                      >
                        Rectangle
                      </button>
                    </div>
                  </div>

                  {/* Crop Container */}
                  <div className={styles.cropContainer}>
                    <div
                      className={styles.cropImageContainer}
                      onClick={handleCropMove}
                    >
                      <img
                        src={originalImageForCrop}
                        alt="Crop"
                        className={styles.cropImage}
                        onLoad={handleImageLoad}
                        style={{
                          width: imageDimensions.width || "auto",
                          height: imageDimensions.height || "auto",
                          transform: `rotate(${rotation}deg)`,
                          filter: `brightness(${brightness}%) contrast(${contrast}%)`,
                        }}
                      />
                      <div
                        className={`${styles.cropOverlay} ${
                          aspectRatio === "circle" ? styles.circle : ""
                        }`}
                        style={{
                          left: cropData.x,
                          top: cropData.y,
                          width: cropData.width,
                          height: cropData.height,
                        }}
                        onMouseDown={handleCropDrag}
                      >
                        <div
                          className={styles.cropHandle + " " + styles.nw}
                          onMouseDown={(e) => handleCropResize(e, "nw")}
                        />
                        <div
                          className={styles.cropHandle + " " + styles.se}
                          onMouseDown={(e) => handleCropResize(e, "se")}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right side: Customization Controls, Preview, Filters */}
                <div className={styles.editorControls}>
                  {/* Customization Controls */}
                  <div className={styles.controlSection}>
                    <label>Rotation: {rotation}°</label>
                    <div className={styles.sliderContainer}>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={rotation}
                        onChange={(e) => setRotation(parseInt(e.target.value))}
                        className={styles.slider}
                      />
                      <button
                        className={styles.resetBtn}
                        onClick={() => setRotation(0)}
                      >
                        Reset
                      </button>
                    </div>

                    <label>Brightness: {brightness}%</label>
                    <div className={styles.sliderContainer}>
                      <input
                        type="range"
                        min="0"
                        max="200"
                        value={brightness}
                        onChange={(e) =>
                          setBrightness(parseInt(e.target.value))
                        }
                        className={styles.slider}
                      />
                      <button
                        className={styles.resetBtn}
                        onClick={() => setBrightness(100)}
                      >
                        Reset
                      </button>
                    </div>

                    <label>Contrast: {contrast}%</label>
                    <div className={styles.sliderContainer}>
                      <input
                        type="range"
                        min="0"
                        max="200"
                        value={contrast}
                        onChange={(e) => setContrast(parseInt(e.target.value))}
                        className={styles.slider}
                      />
                      <button
                        className={styles.resetBtn}
                        onClick={() => setContrast(100)}
                      >
                        Reset
                      </button>
                    </div>

                    <label>Zoom: {zoom}%</label>
                    <div className={styles.sliderContainer}>
                      <input
                        type="range"
                        min="50"
                        max="200"
                        value={zoom}
                        onChange={(e) => setZoom(parseInt(e.target.value))}
                        className={styles.slider}
                      />
                      <button
                        className={styles.resetBtn}
                        onClick={() => setZoom(100)}
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Filter Presets */}
                  <div className={styles.filterSection}>
                    <h4>Filters</h4>
                    <div className={styles.filterButtons}>
                      <button
                        className={`${styles.filterBtn} ${
                          activeFilter === "none" ? styles.active : ""
                        }`}
                        onClick={() => setActiveFilter("none")}
                      >
                        None
                      </button>
                      <button
                        className={`${styles.filterBtn} ${
                          activeFilter === "grayscale" ? styles.active : ""
                        }`}
                        onClick={() => setActiveFilter("grayscale")}
                      >
                        Grayscale
                      </button>
                      <button
                        className={`${styles.filterBtn} ${
                          activeFilter === "sepia" ? styles.active : ""
                        }`}
                        onClick={() => setActiveFilter("sepia")}
                      >
                        Sepia
                      </button>
                      <button
                        className={`${styles.filterBtn} ${
                          activeFilter === "vintage" ? styles.active : ""
                        }`}
                        onClick={() => setActiveFilter("vintage")}
                      >
                        Vintage
                      </button>
                      <button
                        className={`${styles.filterBtn} ${
                          activeFilter === "cool" ? styles.active : ""
                        }`}
                        onClick={() => setActiveFilter("cool")}
                      >
                        Cool
                      </button>
                      <button
                        className={`${styles.filterBtn} ${
                          activeFilter === "warm" ? styles.active : ""
                        }`}
                        onClick={() => setActiveFilter("warm")}
                      >
                        Warm
                      </button>
                    </div>
                  </div>

                  {/* Preview Section */}
                  <div className={styles.previewSection}>
                    <h4>Preview</h4>
                    <div className={styles.previewContainer}>
                      <div className={styles.previewAvatar}>
                        <img
                          src={originalImageForCrop}
                          alt="Preview"
                          className={`${styles.previewImage} ${
                            aspectRatio === "circle" ? styles.circle : ""
                          }`}
                          style={{
                            transform: `rotate(${rotation}deg)`,
                            filter: `brightness(${brightness}%) contrast(${contrast}%)`,
                          }}
                        />
                      </div>
                      <div className={styles.previewInfo}>
                        <p>Shape: {aspectRatio}</p>
                        <p>Rotation: {rotation}°</p>
                        <p>Brightness: {brightness}%</p>
                        <p>Contrast: {contrast}%</p>
                        <p>Filter: {activeFilter}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.cropInstructions}>
                <p>• Click and drag to move the crop area</p>
                <p>• Drag the corners to resize</p>
                <p>
                  • Use sliders to adjust brightness, contrast, rotation, and
                  zoom
                </p>
                <p>• Try different filters for unique looks</p>
              </div>
            </div>

            <div className={styles.modalActions}>
              {/* Reset All Button */}
              <button
                className={styles.resetAllBtn}
                onClick={() => {
                  setRotation(0);
                  setBrightness(100);
                  setContrast(100);
                  setZoom(100);
                  handleAspectRatioChange("square");
                  setActiveFilter("none");
                }}
              >
                <FaRedo /> Reset All
              </button>
              <button
                className={styles.cancelButton}
                onClick={handleCropCancel}
              >
                Cancel
              </button>
              <button
                className={styles.confirmButton}
                onClick={handleCropConfirm}
                disabled={isUploading}
              >
                {isUploading ? "Saving..." : "Apply & Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Name Change Confirmation Modal */}
      <ConfirmationModal
        isOpen={showNameConfirmModal}
        onClose={handleNameChangeCancel}
        onConfirm={handleNameChangeConfirm}
        title="Confirm Name Change"
        message={
          <p>
            Are you sure you want to change your name to{" "}
            <strong>{pendingNameChange}</strong>?
          </p>
        }
        confirmButtonText="Change Name" // Custom text for the confirm button
      />

      {showChatWindow && chatRecipient && currentUser && (
        <ChatWindow
          recipient={chatRecipient}
          currentUser={currentUser}
          onClose={() => setShowChatWindow(false)}
        />
      )}
    </div>
  );
};

export default Profile;
