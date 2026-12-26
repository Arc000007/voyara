// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract SimpleVendorRegistry {
    address public immutable reviewer = msg.sender;
    struct Vendor { address wallet; bool verified; uint32 reviews; uint64 points; }
    mapping(bytes32 => Vendor) public vendors;
    mapping(address => bytes32) public idOf;
    bytes32[] public ids;
    mapping(bytes32 => bool) public rated;
    event Registered(bytes32 indexed id, address indexed wallet);
    event Verification(bytes32 indexed id, bool verified);
    event Rated(bytes32 indexed id, bytes32 indexed stay, uint8 stars);

    function count() external view returns (uint256) { return ids.length; }

    function register(bytes32 id) external {
        require(msg.sender != reviewer && id != 0 && idOf[msg.sender] == 0 && vendors[id].wallet == address(0));
        vendors[id].wallet = msg.sender;
        idOf[msg.sender] = id;
        ids.push(id);
        emit Registered(id, msg.sender);
    }

    function verify(bytes32 id, bool value) external {
        Vendor storage v = vendors[id];
        require(msg.sender == reviewer && v.wallet != address(0) && value != v.verified);
        v.verified = value;
        emit Verification(id, value);
    }

    // The reviewer attests to a completed stay off chain.
    function rate(bytes32 id, bytes32 stay, uint8 stars) external {
        Vendor storage v = vendors[id];
        require(msg.sender == reviewer && v.verified && stay != 0 && !rated[stay]);
        require(stars >= 1 && stars <= 5);
        rated[stay] = true;
        v.reviews++;
        v.points += stars;
        emit Rated(id, stay, stars);
    }

    function active(address wallet) external view returns (bool) {
        return vendors[idOf[wallet]].verified;
    }
}
